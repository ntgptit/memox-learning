export async function resolveCoverId({ reusedId, publish, upload, saveId, log = () => {} }) {
  if (reusedId) {
    const res = await publish(reusedId)
    const row = res.results?.find((r) => r.id === reusedId)
    if (row && (row.status === 'published' || row.status === 'already_published')) return reusedId
    if (row?.errorCode !== 'not_found') throw new Error(`publish-batch failed for ${reusedId}: ${JSON.stringify(res)}`)
    log(`cover id ${reusedId} is unknown to the media service, uploading again`)
  }
  const id = await upload()
  await saveId(id)
  const res = await publish(id)
  if (res.summary?.failed > 0) throw new Error(`publish-batch failed for ${id}: ${JSON.stringify(res)}`)
  return id
}
