import MediaService, { type MediaCleanupJob } from '#services/templates/media_service'

/** Deletes one MinIO object that no template uses any more. */
export default async function mediaCleanup(job: MediaCleanupJob) {
  await MediaService.cleanup(job)
}
