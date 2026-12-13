import ContactImportService, { type ImportJob } from '#services/contacts/contact_import_service'

/** Turns an uploaded or pasted list into contacts (see ContactImportService). */
export default async function contactImport(job: ImportJob) {
  await ContactImportService.run(job)
}
