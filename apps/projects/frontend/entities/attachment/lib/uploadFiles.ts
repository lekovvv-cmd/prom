export async function uploadFiles(
  files: File[],
  upload: (file: File) => Promise<unknown>,
) {
  const results = await Promise.allSettled(files.map((file) => upload(file)));
  return files.filter((_, index) => results[index].status === "rejected");
}
