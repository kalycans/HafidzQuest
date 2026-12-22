-- Migration: Sinkronisasi PIN 6-digit QLMS v1 & keamanan RPC login Santri GenQuPa
-- Tanggal: 2026-12-22

-- 1. Pastikan kolom pada tabel public.students sesuai format QLMS v1
ALTER TABLE public.students
  ALTER COLUMN nis TYPE TEXT USING nis::TEXT;

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS nama_panggilan TEXT,
  ADD COLUMN IF NOT EXISTS nama_ortu TEXT,
  ADD COLUMN IF NOT EXISTS pin TEXT,
  ADD COLUMN IF NOT EXISTS pin_updated_at TIMESTAMPTZ;

-- Pastikan pin_hash boleh NULL bila santri memakai PIN teks dari QLMS v1
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'students'
      AND column_name = 'pin_hash'
      AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE public.students ALTER COLUMN pin_hash DROP NOT NULL;
  END IF;
END $$;

-- Constraint format PIN tepat 6 digit angka (mempertahankan leading zero seperti '001234')
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'students_pin_6_digits_check'
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_pin_6_digits_check
      CHECK (pin IS NULL OR pin ~ '^[0-9]{6}$');
  END IF;
END $$;

-- Partial UNIQUE index agar tidak ada dua santri dengan PIN aktif yang sama
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_pin_unique
  ON public.students (pin)
  WHERE pin IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_students_nis_lower
  ON public.students (lower(trim(nis)));

-- 2. RPC Login Santri yang aman (SECURITY DEFINER, tanpa mengekspos tabel students ke anon)
CREATE OR REPLACE FUNCTION public.login_santri_hafidzquest(
  p_identifier TEXT,
  p_pin TEXT
)
RETURNS TABLE (
  status TEXT,
  student_id UUID,
  nis TEXT,
  full_name TEXT,
  nickname TEXT,
  class_id UUID,
  class_name TEXT,
  teacher_id UUID,
  teacher_name TEXT,
  username TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_identifier TEXT := trim(COALESCE(p_identifier, ''));
  v_pin TEXT := trim(COALESCE(p_pin, ''));
  v_match_count INT := 0;
BEGIN
  IF v_identifier = '' OR v_pin !~ '^[0-9]{6}$' THEN
    RETURN QUERY SELECT
      'INVALID_PIN'::TEXT, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT,
      NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT, NULL::TEXT;
    RETURN;
  END IF;

  -- Prioritas 1: Cocokkan berdasarkan NIS (case-insensitive) + PIN
  SELECT count(*) INTO v_match_count
  FROM public.students s
  WHERE s.is_active = true
    AND lower(trim(s.nis)) = lower(v_identifier)
    AND s.pin = v_pin;

  IF v_match_count = 1 THEN
    RETURN QUERY
    SELECT
      'OK'::TEXT,
      s.id,
      s.nis,
      s.full_name,
      COALESCE(s.nama_panggilan, s.nickname, s.full_name),
      c.id,
      c.name,
      p.id,
      p.full_name,
      s.username
    FROM public.students s
    LEFT JOIN public.classes c ON c.id = s.class_id
    LEFT JOIN public.profiles p ON p.id = c.teacher_id
    WHERE s.is_active = true
      AND lower(trim(s.nis)) = lower(v_identifier)
      AND s.pin = v_pin
    LIMIT 1;
    RETURN;
  END IF;

  -- Prioritas 2: Cocokkan berdasarkan Nama Lengkap atau Nama Panggilan + PIN
  SELECT count(*) INTO v_match_count
  FROM public.students s
  WHERE s.is_active = true
    AND s.pin = v_pin
    AND (
      lower(trim(s.full_name)) = lower(v_identifier)
      OR lower(trim(COALESCE(s.nama_panggilan, s.nickname, ''))) = lower(v_identifier)
      OR lower(trim(COALESCE(s.username, ''))) = lower(v_identifier)
    );

  IF v_match_count = 1 THEN
    RETURN QUERY
    SELECT
      'OK'::TEXT,
      s.id,
      s.nis,
      s.full_name,
      COALESCE(s.nama_panggilan, s.nickname, s.full_name),
      c.id,
      c.name,
      p.id,
      p.full_name,
      s.username
    FROM public.students s
    LEFT JOIN public.classes c ON c.id = s.class_id
    LEFT JOIN public.profiles p ON p.id = c.teacher_id
    WHERE s.is_active = true
      AND s.pin = v_pin
      AND (
        lower(trim(s.full_name)) = lower(v_identifier)
        OR lower(trim(COALESCE(s.nama_panggilan, s.nickname, ''))) = lower(v_identifier)
        OR lower(trim(COALESCE(s.username, ''))) = lower(v_identifier)
      )
    LIMIT 1;
    RETURN;
  ELSIF v_match_count > 1 THEN
    RETURN QUERY SELECT
      'AMBIGUOUS_NAME'::TEXT, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT,
      NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT, NULL::TEXT;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    'NOT_FOUND'::TEXT, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::TEXT,
    NULL::UUID, NULL::TEXT, NULL::UUID, NULL::TEXT, NULL::TEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.login_santri_hafidzquest(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.login_santri_hafidzquest(TEXT, TEXT) TO anon, authenticated;

-- 3. Perbarui submit_student_session_result agar menerima PIN teks QLMS maupun pin_hash
CREATE OR REPLACE FUNCTION public.submit_student_session_result(
  p_username TEXT,
  p_pin TEXT,
  p_payload JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_student_id UUID;
  v_session_id UUID;
  v_pin TEXT := trim(COALESCE(p_pin, ''));
  v_identifier TEXT := trim(COALESCE(p_username, ''));
BEGIN
  SELECT s.id INTO v_student_id
  FROM public.students s
  WHERE s.is_active = true
    AND (
      lower(trim(s.username)) = lower(v_identifier)
      OR lower(trim(s.nis)) = lower(v_identifier)
    )
    AND (
      s.pin = v_pin
      OR (s.pin_hash IS NOT NULL AND s.pin_hash = encode(digest(v_pin, 'sha256'), 'hex'))
    )
  LIMIT 1;

  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'Santri tidak ditemukan atau PIN tidak cocok';
  END IF;

  INSERT INTO public.game_sessions (
    student_id,
    client_session_id,
    mode,
    category,
    juz,
    portion,
    question_count,
    correct_count,
    score,
    accuracy_percent,
    lantern_lit,
    wrong_items,
    played_at
  )
  VALUES (
    v_student_id,
    p_payload->>'client_session_id',
    p_payload->>'mode',
    p_payload->>'category',
    (p_payload->>'juz')::INT,
    p_payload->>'portion',
    (p_payload->>'question_count')::INT,
    (p_payload->>'correct_count')::INT,
    (p_payload->>'score')::INT,
    (p_payload->>'accuracy_percent')::INT,
    COALESCE((p_payload->>'lantern_lit')::BOOLEAN, false),
    COALESCE(p_payload->'wrong_items', '[]'::JSONB),
    COALESCE((p_payload->>'played_at')::TIMESTAMPTZ, now())
  )
  ON CONFLICT (student_id, client_session_id) DO UPDATE
    SET score = EXCLUDED.score,
        accuracy_percent = EXCLUDED.accuracy_percent,
        lantern_lit = EXCLUDED.lantern_lit
  RETURNING id INTO v_session_id;

  RETURN v_session_id;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_student_session_result(TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_student_session_result(TEXT, TEXT, JSONB) TO anon, authenticated;

-- 4. RLS Policies untuk tabel students (mencegah akses anon langsung ke kolom pin)
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

REVOKE SELECT ON public.students FROM anon;

DROP POLICY IF EXISTS "superadmin_full_students" ON public.students;
CREATE POLICY "superadmin_full_students" ON public.students
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'superadmin' AND p.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'superadmin' AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "guru_read_assigned_students" ON public.students;
CREATE POLICY "guru_read_assigned_students" ON public.students
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.classes c
      JOIN public.profiles p ON p.id = auth.uid()
      WHERE c.id = students.class_id
        AND c.teacher_id = auth.uid()
        AND p.role = 'guru'
        AND p.is_active = true
    )
  );
