// 자동 생성: node scripts/local-db/gen-types.mjs — 손대지 않음. 읽지 말고 Tables<"x">로 쓴다.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      academy_state: {
        Row: {
          id: string
          data: Json
          updated_at: string
        }
        Insert: {
          id: string
          data: Json
          updated_at?: string
        }
        Update: {
          id?: string
          data?: Json
          updated_at?: string
        }
        Relationships: []
      }
      assessment_results: {
        Row: {
          assessment_id: number
          student_id: string
          score: number | null
        }
        Insert: {
          assessment_id: number
          student_id: string
          score?: number | null
        }
        Update: {
          assessment_id?: number
          student_id?: string
          score?: number | null
        }
        Relationships: []
      }
      assessments: {
        Row: {
          id: number
          class_id: string
          date: string
          title: string
          max_score: number | null
        }
        Insert: {
          id?: number
          class_id: string
          date: string
          title: string
          max_score?: number | null
        }
        Update: {
          id?: number
          class_id?: string
          date?: string
          title?: string
          max_score?: number | null
        }
        Relationships: []
      }
      attendance: {
        Row: {
          class_id: string
          date: string
          student_id: string
          status: string
          reason: string | null
          recorded_by: string | null
          updated_at: string
        }
        Insert: {
          class_id: string
          date: string
          student_id: string
          status: string
          reason?: string | null
          recorded_by?: string | null
          updated_at?: string
        }
        Update: {
          class_id?: string
          date?: string
          student_id?: string
          status?: string
          reason?: string | null
          recorded_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      bell_commands: {
        Row: {
          seq: number
          device_id: string
          boot: string
          action: string
          sound: number
          state: string
          detail: string
          created_at: string
          updated_at: string
        }
        Insert: {
          seq?: number
          device_id: string
          boot: string
          action: string
          sound?: number
          state?: string
          detail?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          seq?: number
          device_id?: string
          boot?: string
          action?: string
          sound?: number
          state?: string
          detail?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      bell_config: {
        Row: {
          id: number
          revision: number
          data: Json
          save_id: string | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          id?: number
          revision: number
          data: Json
          save_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          revision?: number
          data?: Json
          save_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      bell_config_history: {
        Row: {
          revision: number
          data: Json
          created_at: string
          created_by: string | null
        }
        Insert: {
          revision: number
          data: Json
          created_at?: string
          created_by?: string | null
        }
        Update: {
          revision?: number
          data?: Json
          created_at?: string
          created_by?: string | null
        }
        Relationships: []
      }
      bell_devices: {
        Row: {
          id: string
          token_hash: string | null
          created_at: string
          seen_at: string | null
          state: Json | null
        }
        Insert: {
          id: string
          token_hash?: string | null
          created_at?: string
          seen_at?: string | null
          state?: Json | null
        }
        Update: {
          id?: string
          token_hash?: string | null
          created_at?: string
          seen_at?: string | null
          state?: Json | null
        }
        Relationships: []
      }
      bell_firmware: {
        Row: {
          version: string
          url: string
          md5: string
          size: number
          active: boolean
          created_at: string
        }
        Insert: {
          version: string
          url: string
          md5: string
          size: number
          active?: boolean
          created_at?: string
        }
        Update: {
          version?: string
          url?: string
          md5?: string
          size?: number
          active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      bell_sounds: {
        Row: {
          id: string
          name: string
          notes: Json | null
          audio: string | null
          updated_at: string
          audio_hash: string | null
          audio_size: number | null
        }
        Insert: {
          id: string
          name: string
          notes?: Json | null
          audio?: string | null
          updated_at?: string
          audio_hash?: string | null
          audio_size?: number | null
        }
        Update: {
          id?: string
          name?: string
          notes?: Json | null
          audio?: string | null
          updated_at?: string
          audio_hash?: string | null
          audio_size?: number | null
        }
        Relationships: []
      }
      bookr_reads: {
        Row: {
          id: number
          bookr_id: number
          title: string
          level: number | null
          status: string
          first_open: string | null
          completed_at: string | null
          minutes: number
          reading_count: number
          exercises: number
        }
        Insert: {
          id?: number
          bookr_id: number
          title: string
          level?: number | null
          status: string
          first_open?: string | null
          completed_at?: string | null
          minutes?: number
          reading_count?: number
          exercises?: number
        }
        Update: {
          id?: number
          bookr_id?: number
          title?: string
          level?: number | null
          status?: string
          first_open?: string | null
          completed_at?: string | null
          minutes?: number
          reading_count?: number
          exercises?: number
        }
        Relationships: []
      }
      bookr_students: {
        Row: {
          bookr_id: number
          name: string
          class_name: string | null
          student_id: string | null
          last_synced_at: string
          campus: string
        }
        Insert: {
          bookr_id: number
          name: string
          class_name?: string | null
          student_id?: string | null
          last_synced_at?: string
          campus?: string
        }
        Update: {
          bookr_id?: number
          name?: string
          class_name?: string | null
          student_id?: string | null
          last_synced_at?: string
          campus?: string
        }
        Relationships: []
      }
      bookr_sync_runs: {
        Row: {
          id: number
          ran_at: string
          students: number | null
          records: number | null
          ran_by: string | null
          campus: string | null
        }
        Insert: {
          id?: number
          ran_at?: string
          students?: number | null
          records?: number | null
          ran_by?: string | null
          campus?: string | null
        }
        Update: {
          id?: number
          ran_at?: string
          students?: number | null
          records?: number | null
          ran_by?: string | null
          campus?: string | null
        }
        Relationships: []
      }
      calendar_events: {
        Row: {
          id: number
          title: string
          start_date: string
          end_date: string
          kind: string
          audience: string
          note: string | null
        }
        Insert: {
          id?: number
          title: string
          start_date: string
          end_date: string
          kind: string
          audience?: string
          note?: string | null
        }
        Update: {
          id?: number
          title?: string
          start_date?: string
          end_date?: string
          kind?: string
          audience?: string
          note?: string | null
        }
        Relationships: []
      }
      class_exam_periods: {
        Row: {
          id: number
          class_id: string
          start_date: string
          end_date: string
          note: string | null
        }
        Insert: {
          id?: number
          class_id: string
          start_date: string
          end_date: string
          note?: string | null
        }
        Update: {
          id?: number
          class_id?: string
          start_date?: string
          end_date?: string
          note?: string | null
        }
        Relationships: []
      }
      class_homerooms: {
        Row: {
          id: number
          class_id: string
          teacher_id: string
          started_at: string
          ended_at: string | null
        }
        Insert: {
          id?: number
          class_id: string
          teacher_id: string
          started_at: string
          ended_at?: string | null
        }
        Update: {
          id?: number
          class_id?: string
          teacher_id?: string
          started_at?: string
          ended_at?: string | null
        }
        Relationships: []
      }
      class_homework_checks: {
        Row: {
          rule_id: number
          date: string
          student_id: string
          done: boolean
          recorded_by: string | null
          recorded_at: string
          completion: string | null
        }
        Insert: {
          rule_id: number
          date: string
          student_id: string
          done: boolean
          recorded_by?: string | null
          recorded_at?: string
          completion?: string | null
        }
        Update: {
          rule_id?: number
          date?: string
          student_id?: string
          done?: boolean
          recorded_by?: string | null
          recorded_at?: string
          completion?: string | null
        }
        Relationships: []
      }
      class_homework_rules: {
        Row: {
          id: number
          class_id: string
          title: string
          kind: string
          weekdays: number[] | null
          course: string | null
          dates: string[] | null
          start_date: string
          end_date: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: number
          class_id: string
          title: string
          kind: string
          weekdays?: number[] | null
          course?: string | null
          dates?: string[] | null
          start_date?: string
          end_date?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: number
          class_id?: string
          title?: string
          kind?: string
          weekdays?: number[] | null
          course?: string | null
          dates?: string[] | null
          start_date?: string
          end_date?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      classes: {
        Row: {
          id: string
          name: string
          program: string
          days: string
          room_id: string | null
          homeroom_teacher_id: string | null
          reading_platform: string | null
          sort: number
          term_id: string
          prev_class_id: string | null
        }
        Insert: {
          id: string
          name: string
          program: string
          days: string
          room_id?: string | null
          homeroom_teacher_id?: string | null
          reading_platform?: string | null
          sort?: number
          term_id?: string
          prev_class_id?: string | null
        }
        Update: {
          id?: string
          name?: string
          program?: string
          days?: string
          room_id?: string | null
          homeroom_teacher_id?: string | null
          reading_platform?: string | null
          sort?: number
          term_id?: string
          prev_class_id?: string | null
        }
        Relationships: []
      }
      counseling_notes: {
        Row: {
          id: number
          student_id: string
          kind: string
          content: string
          created_by: string | null
          created_at: string
          contact_id: number | null
          target: string | null
          target_label: string | null
          contacted_at: string | null
        }
        Insert: {
          id?: number
          student_id: string
          kind: string
          content: string
          created_by?: string | null
          created_at?: string
          contact_id?: number | null
          target?: string | null
          target_label?: string | null
          contacted_at?: string | null
        }
        Update: {
          id?: number
          student_id?: string
          kind?: string
          content?: string
          created_by?: string | null
          created_at?: string
          contact_id?: number | null
          target?: string | null
          target_label?: string | null
          contacted_at?: string | null
        }
        Relationships: []
      }
      courses: {
        Row: {
          id: number
          name: string
          textbook: string | null
        }
        Insert: {
          id?: number
          name: string
          textbook?: string | null
        }
        Update: {
          id?: number
          name?: string
          textbook?: string | null
        }
        Relationships: []
      }
      credit_events: {
        Row: {
          id: number
          student_id: string
          class_id: string | null
          reason_id: number | null
          points: number
          note: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: number
          student_id: string
          class_id?: string | null
          reason_id?: number | null
          points: number
          note?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: number
          student_id?: string
          class_id?: string | null
          reason_id?: number | null
          points?: number
          note?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      credit_reasons: {
        Row: {
          id: number
          class_id: string | null
          name: string
          points: number
          icon: string | null
          hidden: boolean
        }
        Insert: {
          id?: number
          class_id?: string | null
          name: string
          points: number
          icon?: string | null
          hidden?: boolean
        }
        Update: {
          id?: number
          class_id?: string | null
          name?: string
          points?: number
          icon?: string | null
          hidden?: boolean
        }
        Relationships: []
      }
      enrollment_history: {
        Row: {
          id: number
          class_id: string
          student_id: string
          started_at: string
          ended_at: string | null
        }
        Insert: {
          id?: number
          class_id: string
          student_id: string
          started_at: string
          ended_at?: string | null
        }
        Update: {
          id?: number
          class_id?: string
          student_id?: string
          started_at?: string
          ended_at?: string | null
        }
        Relationships: []
      }
      enrollments: {
        Row: {
          class_id: string
          student_id: string
          is_homeroom: boolean
        }
        Insert: {
          class_id: string
          student_id: string
          is_homeroom?: boolean
        }
        Update: {
          class_id?: string
          student_id?: string
          is_homeroom?: boolean
        }
        Relationships: []
      }
      exam_answers: {
        Row: {
          paper_id: number
          no: number
          student_id: string
          response: string | null
          mark: string | null
          points: number | null
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          paper_id: number
          no: number
          student_id: string
          response?: string | null
          mark?: string | null
          points?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          paper_id?: number
          no?: number
          student_id?: string
          response?: string | null
          mark?: string | null
          points?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      exam_items: {
        Row: {
          paper_id: number
          no: number
          kind: string
          answer: string
          points: number
          topic: string | null
          content: Json | null
        }
        Insert: {
          paper_id: number
          no: number
          kind: string
          answer: string
          points?: number
          topic?: string | null
          content?: Json | null
        }
        Update: {
          paper_id?: number
          no?: number
          kind?: string
          answer?: string
          points?: number
          topic?: string | null
          content?: Json | null
        }
        Relationships: []
      }
      exam_papers: {
        Row: {
          id: number
          assessment_id: number
          subject: string
          sort: number
        }
        Insert: {
          id?: number
          assessment_id: number
          subject: string
          sort?: number
        }
        Update: {
          id?: number
          assessment_id?: number
          subject?: string
          sort?: number
        }
        Relationships: []
      }
      homework_records: {
        Row: {
          lesson_item_id: number
          student_id: string
          completion: string
          recorded_at: string
          recorded_by: string | null
        }
        Insert: {
          lesson_item_id: number
          student_id: string
          completion: string
          recorded_at?: string
          recorded_by?: string | null
        }
        Update: {
          lesson_item_id?: number
          student_id?: string
          completion?: string
          recorded_at?: string
          recorded_by?: string | null
        }
        Relationships: []
      }
      learning_assignments: {
        Row: {
          id: number
          class_id: string | null
          title: string
          app: string
          activity: string
          content_version: number
          config: Json
          opens_on: string
          due_on: string
          created_by: string | null
          created_at: string
          student_id: string | null
        }
        Insert: {
          id?: number
          class_id?: string | null
          title: string
          app?: string
          activity: string
          content_version?: number
          config: Json
          opens_on: string
          due_on: string
          created_by?: string | null
          created_at?: string
          student_id?: string | null
        }
        Update: {
          id?: number
          class_id?: string | null
          title?: string
          app?: string
          activity?: string
          content_version?: number
          config?: Json
          opens_on?: string
          due_on?: string
          created_by?: string | null
          created_at?: string
          student_id?: string | null
        }
        Relationships: []
      }
      learning_attempts: {
        Row: {
          id: string
          assignment_id: number
          student_id: string
          score: number
          max_score: number
          passed: boolean
          payload: Json
          submitted_at: string
        }
        Insert: {
          id: string
          assignment_id: number
          student_id: string
          score: number
          max_score: number
          passed: boolean
          payload?: Json
          submitted_at?: string
        }
        Update: {
          id?: string
          assignment_id?: number
          student_id?: string
          score?: number
          max_score?: number
          passed?: boolean
          payload?: Json
          submitted_at?: string
        }
        Relationships: []
      }
      learning_recipients: {
        Row: {
          assignment_id: number
          student_id: string
          revoked_at: string | null
        }
        Insert: {
          assignment_id: number
          student_id: string
          revoked_at?: string | null
        }
        Update: {
          assignment_id?: number
          student_id?: string
          revoked_at?: string | null
        }
        Relationships: []
      }
      lesson_items: {
        Row: {
          id: number
          class_id: string
          date: string
          lesson_no: number | null
          course: string | null
          progress: string | null
          homework: string | null
          homework_due: string | null
          actual_progress: string | null
          actual_done: boolean
          updated_at: string
        }
        Insert: {
          id?: number
          class_id: string
          date: string
          lesson_no?: number | null
          course?: string | null
          progress?: string | null
          homework?: string | null
          homework_due?: string | null
          actual_progress?: string | null
          actual_done?: boolean
          updated_at?: string
        }
        Update: {
          id?: number
          class_id?: string
          date?: string
          lesson_no?: number | null
          course?: string | null
          progress?: string | null
          homework?: string | null
          homework_due?: string | null
          actual_progress?: string | null
          actual_done?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      listening_drafts: {
        Row: {
          assignment_id: number
          student_id: string
          words: Json
          ms: number
          updated_at: string
        }
        Insert: {
          assignment_id: number
          student_id: string
          words?: Json
          ms?: number
          updated_at?: string
        }
        Update: {
          assignment_id?: number
          student_id?: string
          words?: Json
          ms?: number
          updated_at?: string
        }
        Relationships: []
      }
      listening_found: {
        Row: {
          student_id: string
          key: string
          version: number
          words: Json
        }
        Insert: {
          student_id: string
          key: string
          version: number
          words?: Json
        }
        Update: {
          student_id?: string
          key?: string
          version?: number
          words?: Json
        }
        Relationships: []
      }
      listening_sets: {
        Row: {
          key: string
          version: number
          book: string
          title: string
          sort: number
          blanks: number
          audio: string
          script: Json
          created_at: string
        }
        Insert: {
          key: string
          version?: number
          book: string
          title: string
          sort?: number
          blanks: number
          audio: string
          script: Json
          created_at?: string
        }
        Update: {
          key?: string
          version?: number
          book?: string
          title?: string
          sort?: number
          blanks?: number
          audio?: string
          script?: Json
          created_at?: string
        }
        Relationships: []
      }
      onehour_checks: {
        Row: {
          class_id: string
          date: string
          student_id: string
          word: boolean
          sentence: boolean
          speaking: boolean
          updated_at: string
        }
        Insert: {
          class_id: string
          date: string
          student_id: string
          word?: boolean
          sentence?: boolean
          speaking?: boolean
          updated_at?: string
        }
        Update: {
          class_id?: string
          date?: string
          student_id?: string
          word?: boolean
          sentence?: boolean
          speaking?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      parent_links: {
        Row: {
          parent_user_id: string
          student_id: string
        }
        Insert: {
          parent_user_id: string
          student_id: string
        }
        Update: {
          parent_user_id?: string
          student_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          user_id: string
          login_id: string
          role: string
          display_name: string
          teacher_id: string | null
          student_id: string | null
        }
        Insert: {
          user_id: string
          login_id: string
          role: string
          display_name: string
          teacher_id?: string | null
          student_id?: string | null
        }
        Update: {
          user_id?: string
          login_id?: string
          role?: string
          display_name?: string
          teacher_id?: string | null
          student_id?: string | null
        }
        Relationships: []
      }
      reading_logs: {
        Row: {
          id: number
          student_id: string
          books_total: number
          recorded_on: string
          recorded_by: string | null
          created_at: string
        }
        Insert: {
          id?: number
          student_id: string
          books_total: number
          recorded_on?: string
          recorded_by?: string | null
          created_at?: string
        }
        Update: {
          id?: number
          student_id?: string
          books_total?: number
          recorded_on?: string
          recorded_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      report_cards: {
        Row: {
          student_id: string
          class_id: string
          month: string
          body: Json
          published_at: string
          published_by: string | null
        }
        Insert: {
          student_id: string
          class_id: string
          month: string
          body: Json
          published_at?: string
          published_by?: string | null
        }
        Update: {
          student_id?: string
          class_id?: string
          month?: string
          body?: Json
          published_at?: string
          published_by?: string | null
        }
        Relationships: []
      }
      rooms: {
        Row: {
          id: string
          name: string
          capacity: number | null
        }
        Insert: {
          id: string
          name: string
          capacity?: number | null
        }
        Update: {
          id?: string
          name?: string
          capacity?: number | null
        }
        Relationships: []
      }
      student_contacts: {
        Row: {
          id: number
          student_id: string
          relation: string
          label: string | null
          phone: string | null
          is_primary: boolean
          created_at: string
        }
        Insert: {
          id?: number
          student_id: string
          relation: string
          label?: string | null
          phone?: string | null
          is_primary?: boolean
          created_at?: string
        }
        Update: {
          id?: number
          student_id?: string
          relation?: string
          label?: string | null
          phone?: string | null
          is_primary?: boolean
          created_at?: string
        }
        Relationships: []
      }
      student_homework: {
        Row: {
          id: number
          class_id: string | null
          student_id: string
          title: string
          due_date: string | null
          done: boolean
          done_at: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: number
          class_id?: string | null
          student_id: string
          title: string
          due_date?: string | null
          done?: boolean
          done_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: number
          class_id?: string | null
          student_id?: string
          title?: string
          due_date?: string | null
          done?: boolean
          done_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      students: {
        Row: {
          id: string
          name_ko: string
          name_en: string | null
          grade: string | null
          school: string | null
          status: string
          note: string | null
          homeroom_class_id: string | null
        }
        Insert: {
          id: string
          name_ko: string
          name_en?: string | null
          grade?: string | null
          school?: string | null
          status?: string
          note?: string | null
          homeroom_class_id?: string | null
        }
        Update: {
          id?: string
          name_ko?: string
          name_en?: string | null
          grade?: string | null
          school?: string | null
          status?: string
          note?: string | null
          homeroom_class_id?: string | null
        }
        Relationships: []
      }
      study_days: {
        Row: {
          student_id: string
          day: string
          ms: number
        }
        Insert: {
          student_id: string
          day: string
          ms: number
        }
        Update: {
          student_id?: string
          day?: string
          ms?: number
        }
        Relationships: []
      }
      study_pace: {
        Row: {
          student_id: string
          activity: string
          ms: number
          cards: number
          updated_at: string
        }
        Insert: {
          student_id: string
          activity: string
          ms: number
          cards: number
          updated_at?: string
        }
        Update: {
          student_id?: string
          activity?: string
          ms?: number
          cards?: number
          updated_at?: string
        }
        Relationships: []
      }
      study_phases: {
        Row: {
          student_id: string
          test_id: number
          mode: string
          dir: string
          targets: string[]
          solved: string[]
          opened_at: string
          days: number[]
        }
        Insert: {
          student_id: string
          test_id: number
          mode: string
          dir: string
          targets: string[]
          solved?: string[]
          opened_at?: string
          days: number[]
        }
        Update: {
          student_id?: string
          test_id?: number
          mode?: string
          dir?: string
          targets?: string[]
          solved?: string[]
          opened_at?: string
          days?: number[]
        }
        Relationships: []
      }
      teachers: {
        Row: {
          id: string
          name: string
          kind: string
          room_id: string | null
          honorific: string | null
          removed_at: string | null
        }
        Insert: {
          id: string
          name: string
          kind: string
          room_id?: string | null
          honorific?: string | null
          removed_at?: string | null
        }
        Update: {
          id?: string
          name?: string
          kind?: string
          room_id?: string | null
          honorific?: string | null
          removed_at?: string | null
        }
        Relationships: []
      }
      terms: {
        Row: {
          id: string
          name: string
          start_date: string
          end_date: string
        }
        Insert: {
          id: string
          name: string
          start_date: string
          end_date: string
        }
        Update: {
          id?: string
          name?: string
          start_date?: string
          end_date?: string
        }
        Relationships: []
      }
      textbook_covers: {
        Row: {
          title: string
          image: string
          updated_at: string
        }
        Insert: {
          title: string
          image: string
          updated_at?: string
        }
        Update: {
          title?: string
          image?: string
          updated_at?: string
        }
        Relationships: []
      }
      textbook_uses: {
        Row: {
          id: number
          title: string
          class_id: string | null
          historical_class_name: string | null
          student_id: string | null
          teacher_id: string | null
          start_date: string
          end_date: string | null
          note: string | null
          created_by: string | null
          created_at: string
          vocab_book_id: number | null
        }
        Insert: {
          id?: number
          title: string
          class_id?: string | null
          historical_class_name?: string | null
          student_id?: string | null
          teacher_id?: string | null
          start_date: string
          end_date?: string | null
          note?: string | null
          created_by?: string | null
          created_at?: string
          vocab_book_id?: number | null
        }
        Update: {
          id?: number
          title?: string
          class_id?: string | null
          historical_class_name?: string | null
          student_id?: string | null
          teacher_id?: string | null
          start_date?: string
          end_date?: string | null
          note?: string | null
          created_by?: string | null
          created_at?: string
          vocab_book_id?: number | null
        }
        Relationships: []
      }
      timetable_slots: {
        Row: {
          id: number
          class_id: string
          weekday: number
          start_time: string
          end_time: string
          course_id: number | null
          teacher_id: string | null
          room_id: string | null
          created_at: string | null
        }
        Insert: {
          id?: number
          class_id: string
          weekday: number
          start_time: string
          end_time: string
          course_id?: number | null
          teacher_id?: string | null
          room_id?: string | null
          created_at?: string | null
        }
        Update: {
          id?: number
          class_id?: string
          weekday?: number
          start_time?: string
          end_time?: string
          course_id?: number | null
          teacher_id?: string | null
          room_id?: string | null
          created_at?: string | null
        }
        Relationships: []
      }
      user_prefs: {
        Row: {
          user_id: string
          vocab: Json
          updated_at: string
        }
        Insert: {
          user_id?: string
          vocab?: Json
          updated_at?: string
        }
        Update: {
          user_id?: string
          vocab?: Json
          updated_at?: string
        }
        Relationships: []
      }
      vocab_books: {
        Row: {
          id: number
          title: string
          hidden: boolean
          sort: number
          kind: string
          verbs_book_id: number | null
          verbs_past: boolean
        }
        Insert: {
          id?: number
          title: string
          hidden?: boolean
          sort?: number
          kind?: string
          verbs_book_id?: number | null
          verbs_past?: boolean
        }
        Update: {
          id?: number
          title?: string
          hidden?: boolean
          sort?: number
          kind?: string
          verbs_book_id?: number | null
          verbs_past?: boolean
        }
        Relationships: []
      }
      vocab_cards: {
        Row: {
          id: string
          day_id: number
          word: string
          meaning: string
          pron: Json | null
          audio: Json | null
          sort: number
          active: boolean
          updated_at: string
          no: string | null
          senses: Json | null
          examples: Json | null
          related: Json | null
        }
        Insert: {
          id?: string
          day_id: number
          word: string
          meaning: string
          pron?: Json | null
          audio?: Json | null
          sort?: number
          active?: boolean
          updated_at?: string
          no?: string | null
          senses?: Json | null
          examples?: Json | null
          related?: Json | null
        }
        Update: {
          id?: string
          day_id?: number
          word?: string
          meaning?: string
          pron?: Json | null
          audio?: Json | null
          sort?: number
          active?: boolean
          updated_at?: string
          no?: string | null
          senses?: Json | null
          examples?: Json | null
          related?: Json | null
        }
        Relationships: []
      }
      vocab_days: {
        Row: {
          id: number
          book_id: number
          n: number
          title: string
        }
        Insert: {
          id?: number
          book_id: number
          n: number
          title: string
        }
        Update: {
          id?: number
          book_id?: number
          n?: number
          title?: string
        }
        Relationships: []
      }
      vocab_runs: {
        Row: {
          id: string
          student_id: string
          test_id: number
          mode: string
          dir: string
          cards: string[]
          state: Json
          version: number
          started_at: string
          finished_at: string | null
          summary: Json | null
        }
        Insert: {
          id: string
          student_id: string
          test_id: number
          mode: string
          dir: string
          cards: string[]
          state?: Json
          version?: number
          started_at?: string
          finished_at?: string | null
          summary?: Json | null
        }
        Update: {
          id?: string
          student_id?: string
          test_id?: number
          mode?: string
          dir?: string
          cards?: string[]
          state?: Json
          version?: number
          started_at?: string
          finished_at?: string | null
          summary?: Json | null
        }
        Relationships: []
      }
      vocab_stars: {
        Row: {
          student_id: string
          card_id: string
        }
        Insert: {
          student_id: string
          card_id: string
        }
        Update: {
          student_id?: string
          card_id?: string
        }
        Relationships: []
      }
      vocab_state: {
        Row: {
          student_id: string
          card_id: string
          status: string
          hard: boolean
          seen: number
          last_at: string
          level: number
          debt: number
        }
        Insert: {
          student_id: string
          card_id: string
          status: string
          hard?: boolean
          seen?: number
          last_at?: string
          level?: number
          debt?: number
        }
        Update: {
          student_id?: string
          card_id?: string
          status?: string
          hard?: boolean
          seen?: number
          last_at?: string
          level?: number
          debt?: number
        }
        Relationships: []
      }
      vocab_undo: {
        Row: {
          student_id: string
          test_id: number
          made_at: string
          state: Json
          runs: Json
          phases: Json
          batch: string | null
        }
        Insert: {
          student_id: string
          test_id: number
          made_at?: string
          state: Json
          runs: Json
          phases: Json
          batch?: string | null
        }
        Update: {
          student_id?: string
          test_id?: number
          made_at?: string
          state?: Json
          runs?: Json
          phases?: Json
          batch?: string | null
        }
        Relationships: []
      }
      word_test_days: {
        Row: {
          test_id: number
          day_id: number
        }
        Insert: {
          test_id: number
          day_id: number
        }
        Update: {
          test_id?: number
          day_id?: number
        }
        Relationships: []
      }
      word_test_results: {
        Row: {
          test_id: number
          student_id: string
          score: number | null
          retest_result: string | null
          retest_score: number | null
          updated_at: string
          override: string | null
          sentence_score: number | null
          status: string
        }
        Insert: {
          test_id: number
          student_id: string
          score?: number | null
          retest_result?: string | null
          retest_score?: number | null
          updated_at?: string
          override?: string | null
          sentence_score?: number | null
          status?: string
        }
        Update: {
          test_id?: number
          student_id?: string
          score?: number | null
          retest_result?: string | null
          retest_score?: number | null
          updated_at?: string
          override?: string | null
          sentence_score?: number | null
          status?: string
        }
        Relationships: []
      }
      word_test_sheets: {
        Row: {
          id: number
          test_id: number
          code: string
          kind: string
          book_id: number | null
          day_from: number
          day_to: number
          sheet: Json
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: number
          test_id: number
          code: string
          kind: string
          book_id?: number | null
          day_from: number
          day_to: number
          sheet: Json
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: number
          test_id?: number
          code?: string
          kind?: string
          book_id?: number | null
          day_from?: number
          day_to?: number
          sheet?: Json
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      word_tests: {
        Row: {
          id: number
          class_id: string
          date: string
          range: string | null
          max_score: number | null
          pass_score: number | null
          verbs: boolean
          sentence_max: number | null
          sentence_pass: number | null
        }
        Insert: {
          id?: number
          class_id: string
          date: string
          range?: string | null
          max_score?: number | null
          pass_score?: number | null
          verbs?: boolean
          sentence_max?: number | null
          sentence_pass?: number | null
        }
        Update: {
          id?: number
          class_id?: string
          date?: string
          range?: string | null
          max_score?: number | null
          pass_score?: number | null
          verbs?: boolean
          sentence_max?: number | null
          sentence_pass?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      word_tests_effective: {
        Row: {
          id: number | null
          class_id: string | null
          date: string | null
          range: string | null
          max_score: number | null
          pass_score: number | null
          effective_pass_score: number | null
        }
        Relationships: []
      }
    }
    Functions: { [_ in never]: never }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
};

type P = Database["public"];
export type Tables<T extends keyof P["Tables"] | keyof P["Views"]> =
  T extends keyof P["Tables"] ? P["Tables"][T]["Row"] : T extends keyof P["Views"] ? P["Views"][T]["Row"] : never;
export type TablesInsert<T extends keyof P["Tables"]> = P["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof P["Tables"]> = P["Tables"][T]["Update"];
