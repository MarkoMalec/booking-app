import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import handleServerError from "../server-error-handle";
import { toast } from "react-hot-toast";

interface CustomError {
  meta: { target: string };
}

interface NotificationOptions {
  message: string;
  type: "success" | "error" | "info" | "warning";
  entityType?: string;
}

type FetchOptions = RequestInit & {
  notification?: NotificationOptions;
};

type FetchSuccessCallback<T = any> = (data: T) => void;
type FetchErrorCallback = (err: Error | string) => void;
type FetchFinallyCallback = () => void;

interface DoFetchConfig<T = any> {
  onSuccessCallback?: FetchSuccessCallback<T>;
  onErrorCallback?: FetchErrorCallback;
  onFinallyCallback?: FetchFinallyCallback;
  refresh?: boolean;
}

interface UseMutatingFetchOptions {
  refresh?: boolean;
}

export const useMutatingFetch = (
  globalOnSuccess?: () => void,
  hookOptions: UseMutatingFetchOptions = {}
) => {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<Error | string | null>(null);

  const { refresh: defaultRefresh = false } = hookOptions;
  const isMutating = isFetching || isPending;

  const doFetch = async <T = any>(
    url: string,
    fetchOptions: FetchOptions = {},
    config: DoFetchConfig<T> = {}
  ) => {
    const {
      onSuccessCallback,
      onErrorCallback,
      onFinallyCallback,
      refresh = defaultRefresh,
    } = config;

    setIsFetching(true);
    setError(null);

    try {
      const defaultHeaders = {
        "Content-Type": "application/json",
        ...(fetchOptions.headers || {}),
      };

      const response = await fetch(url, {
        ...fetchOptions,
        headers: defaultHeaders,
      });

      if (!response.ok) {
        let errorBody = `HTTP error! Status: ${response.status}`;
        try {
          const errorData = await response.json();
          if (errorData && (errorData.message || errorData.error)) {
            errorBody = errorData.message || errorData.error;
          }
        } catch (jsonError) {
          console.warn("Could not parse error response body as JSON.", jsonError);
        }
        throw new Error(errorBody);
      }

      const data = (await response.json()) as T & { error?: string };

      if (data.error) {
        // handleServerError(data.error);
        throw new Error(data.error);
      }

      onSuccessCallback?.(data);
      globalOnSuccess?.();

      return data;
    } catch (error) {
      const processedError =
        error instanceof Error ? error : new Error(String(error));

      setError(processedError);
      onErrorCallback?.(processedError);

      toast.error(
        processedError.message || "Something went wrong, please try again later."
      );
      console.error("An error occurred during fetch:", processedError);
    } finally {
      setIsFetching(false);

      startTransition(() => {
        if (refresh) {
          console.log("Refreshing router...");
          router.refresh();
        }
        onFinallyCallback?.();
      });
    }
  };

  return {
    isMutating,
    doFetch,
    error,
  };
};