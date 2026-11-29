
export interface CourseReference {
  title: string;
  instructor: string | null;
  url: string;
  topics: string[];
  locator: string;
  note: string | null;
}

export interface CourseSource {
  attribution: {
    title: string;
    creator: string;
    contributors_url: string;
    source_url: string;
    revision: string;
    license: string;
    license_url: string;
    license_file_url: string;
    modifications: string;
  };
  read(): Promise<CourseReference[]>;
}
