/** GitHub's own rule: letters, digits and single hyphens inside, up to 39. */
const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export interface ProfileRepo {
  upload: string;
  readme: string;
  create: string;
}

/** Pages of the profile repository, when the name on the card can be a GitHub login. Whether it exists is not checked. */
export function profileRepo(handle: string, defaultHandle: string): ProfileRepo | null {
  if (handle === defaultHandle || !LOGIN.test(handle)) return null;
  const repo = `https://github.com/${handle}/${handle}`;
  return { upload: `${repo}/upload/main`, readme: `${repo}/edit/main/README.md`, create: `https://github.com/new?name=${handle}` };
}
