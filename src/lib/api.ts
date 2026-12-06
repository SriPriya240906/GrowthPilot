const API_BASE_URL =
  (import.meta.env["VITE_API_BASE_URL"] || "http://localhost:8000/api/v1")
    .replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ApiRequestOptions = Omit<RequestInit, "headers"> & {
  token: string;
  headers?: HeadersInit;
};

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions,
): Promise<T> {
  const { token, headers: customHeaders, ...requestOptions } = options;

  const headers = new Headers(customHeaders);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/json");

  if (
    requestOptions.body &&
    !(requestOptions.body instanceof FormData)
  ) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(
      `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`,
      {
        ...requestOptions,
        headers,
      },
    );
  } catch {
    throw new ApiError(
      "Unable to connect to GrowthPilot's backend. Check that the API server is running.",
      0,
    );
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;

    try {
      const errorBody = await response.json();
      const detail = errorBody?.detail;

      if (typeof detail === "string") {
        message = detail;
      } else if (detail) {
        message = JSON.stringify(detail);
      }
    } catch {
      // Keep the default HTTP error message.
    }

    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

