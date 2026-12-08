// An in-memory file system for tests: just enough of File, Directory and Paths.
export const disk = {
  files: new Map<string, string>(),
  dirs: new Set<string>(),
  failNextWrite: false,
  reset() {
    this.files.clear();
    this.dirs.clear();
    this.failNextWrite = false;
  },
};

const join = (parent: { uri: string } | string, name: string) =>
  `${typeof parent === "string" ? parent : parent.uri}/${name}`;

export class Directory {
  uri: string;
  constructor(parent: { uri: string } | string, name: string) {
    this.uri = join(parent, name);
  }
  get exists() {
    return disk.dirs.has(this.uri);
  }
  create() {
    disk.dirs.add(this.uri);
  }
  delete() {
    if (!disk.dirs.has(this.uri)) throw new Error("no such folder");
    disk.dirs.delete(this.uri);
    for (const path of [...disk.files.keys()])
      if (path.startsWith(`${this.uri}/`)) disk.files.delete(path);
  }
}

export class File {
  uri: string;
  constructor(parent: { uri: string } | string, name: string) {
    this.uri = join(parent, name);
  }
  get exists() {
    return disk.files.has(this.uri);
  }
  create() {
    disk.files.set(this.uri, "");
  }
  async write(contents: string) {
    if (disk.failNextWrite) {
      disk.failNextWrite = false;
      throw new Error("disk full");
    }
    disk.files.set(this.uri, contents);
  }
}

export const Paths = { cache: { uri: "file:///cache" } };
