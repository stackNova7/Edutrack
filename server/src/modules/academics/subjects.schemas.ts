import { z } from 'zod'

const SubjectNameSchema = z
  .string({ error: 'Name the subject.' })
  .trim()
  .min(1, 'Name the subject.')
  .max(80, 'Keep subject names to 80 characters or fewer.')

// Null or an empty string clears these.
const SemesterSchema = z
  .string({ error: 'The semester must be text.' })
  .trim()
  .max(40, 'Keep the semester to 40 characters or fewer.')
  .nullish()
const CourseLabelSchema = z
  .string({ error: 'The course must be text.' })
  .trim()
  .max(80, 'Keep the course to 80 characters or fewer.')
  .nullish()

export const CreateSubjectSchema = z.object({
  name: SubjectNameSchema,
  semester: SemesterSchema,
  courseLabel: CourseLabelSchema,
})

export const UpdateSubjectSchema = z
  .object({
    name: SubjectNameSchema.optional(),
    semester: SemesterSchema,
    courseLabel: CourseLabelSchema,
  })
  .refine(
    (input) => Object.values(input).some((value) => value !== undefined),
    'Nothing to update: send a name, semester or course.',
  )
