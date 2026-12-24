interface ImageBBResponse {
  success?: boolean;
  data?: {
    url?: string;
  };
}

export async function uploadAvatar(
  buffer: Buffer
): Promise<string> {
  const apiKey = process.env.IMGBB_API_KEY;

  if (!apiKey) {
    throw new Error("IMAGE_SERVICE_UNAVAILABLE");
  }

  const formData = new FormData();

  formData.append("key", apiKey);
  formData.append("image", buffer.toString("base64"));

  const response = await fetch(
    "https://api.imgbb.com/1/upload",
    {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(20000),
    }
  );

  const result = (await response
    .json()
    .catch(() => null)) as ImageBBResponse | null;

  if (
    !response.ok ||
    !result?.success ||
    !result.data?.url
  ) {
    throw new Error("IMAGE_UPLOAD_FAILED");
  }

  const imageUrl = new URL(result.data.url);

  if (
    imageUrl.protocol !== "https:" ||
    imageUrl.hostname !== "i.ibb.co" ||
    imageUrl.username ||
    imageUrl.password ||
    imageUrl.port
  ) {
    throw new Error("INVALID_IMAGE_URL");
  }

  return imageUrl.toString();
}