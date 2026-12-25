import { Redirect } from "../features/app-shell/Router";

/** The type specimen, for development builds only (slowpaper://specimen). */
export default function SpecimenRoute(): React.JSX.Element {
  if (__DEV__) {
    const { TypeSpecimen } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- an import would put it in every build
      require("../features/type-specimen/TypeSpecimen") as typeof import("../features/type-specimen/TypeSpecimen");
    return <TypeSpecimen />;
  }
  return <Redirect href="/" />;
}
