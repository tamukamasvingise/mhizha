// A phone for tests: in-memory stand-ins for expo-file-system, expo-print and
// expo-sharing, with only what the app uses. Not used by the app. A test file
// takes them with vi.mock('expo-file-system', () => import('../fakes/expoFiles')).
import { createHash } from "node:crypto";

/** Every file on the fake phone, by address, and every folder. */
export const disk = {
  files: new Map<string, string>(),
  dirs: new Set<string>(),
};
/** What the Share menu was opened with, in order. */
export const shared: {
  uri: string;
  name: string;
  text: string;
  options: unknown;
}[] = [];

export function wipePhone(): void {
  disk.files.clear();
  disk.dirs.clear();
  shared.length = 0;
}

type Part = string | File | Directory;
const join = (parts: Part[]) =>
  parts
    .map((p, i) =>
      (typeof p === "string"
        ? i === 0
          ? p
          : p.replace(/^\/+/, "")
        : p.uri
      ).replace(/\/+$/, ""),
    )
    .join("/");

export class Directory {
  uri: string;
  constructor(...parts: Part[]) {
    this.uri = join(parts);
  }
  get name(): string {
    return this.uri.split("/").pop()!;
  }
  get exists(): boolean {
    return disk.dirs.has(this.uri);
  }
  create(): void {
    disk.dirs.add(this.uri);
  }
}

export class File {
  uri: string;
  constructor(...parts: Part[]) {
    this.uri = join(parts);
  }
  get name(): string {
    return this.uri.split("/").pop()!;
  }
  get exists(): boolean {
    return disk.files.has(this.uri);
  }
  get parentDirectory(): Directory {
    return new Directory(this.uri.slice(0, this.uri.lastIndexOf("/")));
  }
  get size(): number {
    return Buffer.byteLength(this.read());
  }
  private read(): string {
    const text = disk.files.get(this.uri);
    if (text === undefined) throw new Error(`No file at ${this.uri}`);
    return text;
  }
  create(): void {
    disk.files.set(this.uri, "");
  }
  write(text: string): void {
    disk.files.set(this.uri, text);
  }
  textSync(): string {
    return this.read();
  }
  async text(): Promise<string> {
    return this.read();
  }
  async base64(): Promise<string> {
    return Buffer.from(this.read()).toString("base64");
  }
  base64Sync(): string {
    return Buffer.from(this.read()).toString("base64");
  }
  async digest(): Promise<string> {
    return createHash("sha256").update(this.read()).digest("hex");
  }
  delete(): void {
    this.read();
    disk.files.delete(this.uri);
  }
  async copy(to: File): Promise<void> {
    disk.files.set(to.uri, this.read());
  }
  async move(to: File): Promise<void> {
    const text = this.read();
    disk.files.delete(this.uri);
    disk.files.set(to.uri, text);
    this.uri = to.uri;
  }
}

export const Paths = {
  document: new Directory("file:///document"),
  cache: new Directory("file:///cache"),
};

let printed = 0;
/** expo-print: the "PDF" is the page itself, so a test can see what was printed. */
export async function printToFileAsync({
  html,
}: {
  html: string;
}): Promise<{ uri: string }> {
  const file = new File(Paths.cache, `Print-${++printed}.pdf`);
  file.write(html);
  return { uri: file.uri };
}

/** expo-sharing. */
export async function shareAsync(
  uri: string,
  options?: unknown,
): Promise<void> {
  const file = new File(uri);
  shared.push({ uri, name: file.name, text: file.textSync(), options });
}
