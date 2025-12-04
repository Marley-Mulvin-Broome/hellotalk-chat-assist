import { dontThrow, err, ok, Result, ResultAsync } from '@freelight-software/dont-throw';

export const downloadFile = async (
  url: string,
): Promise<Result<ArrayBuffer, Error>> => {
  const response = await ResultAsync.fromPromise(fetch(url));

  if (response.isErr()) {
    return err(
      new Error(`Failed to fetch file from ${url}.`, { cause: response.error }),
    );
  }

  if (!response.value.ok) {
    return err(
      new Error(`Failed to download file: ${response.value.statusText}`),
    );
  }

  const arrayBuffer = await ResultAsync.fromPromise(
    response.value.arrayBuffer(),
  );

  if (arrayBuffer.isErr()) {
    return err(
      new Error(`Failed to convert response to ArrayBuffer.`, {
        cause: arrayBuffer.error,
      }),
    );
  }

  return ok(arrayBuffer.value);
};


const parseJsonSafe = dontThrow(JSON.parse);

export const parseJSON = <T>(json: string) => {
  const result = parseJsonSafe(json);
  if (result.isErr()) {
    return err(new Error(`Failed to parse JSON: ${result.error}`));
  }
  return ok(result.value as T);
};
