export interface ReleaseFile {
  path: string;
  bytes: number;
  gzipBytes: number;
  sha256: string;
}

export interface EditorRelease {
  entry: string;
  files: string[];
  bytes: number;
  gzipBytes: number;
  sourceBytes: number;
  license: string;
  version: string;
}

export interface LicenseRecord {
  name: string;
  version: string;
  license: string;
  chosenLicense: string;
  development: boolean;
  noticeFiles?: string[];
}

export interface Release {
  version: string;
  files: ReleaseFile[];
  editors: Record<string, EditorRelease>;
  licenses: LicenseRecord[];
  totalBytes: number;
  totalGzipBytes: number;
}
