import * as t from 'io-ts';
import { isLeft } from 'fp-ts/Either';
import { PathReporter } from "io-ts/PathReporter";


export default function decode<T>(data: T, type: t.Type<T>): T {
  const decoded = type.decode(data);
  if (isLeft(decoded))
    throw new Error(`Could not validate data: ${PathReporter.report(decoded).join("\n")}`);
  return decoded.right;
}