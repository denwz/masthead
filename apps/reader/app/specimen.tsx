import { Redirect } from "expo-router";

import { TypeSpecimen } from "../features/type-specimen/TypeSpecimen";

/** The type specimen, for development builds only (masthead://specimen). */
export default function SpecimenRoute(): React.JSX.Element {
  return __DEV__ ? <TypeSpecimen /> : <Redirect href="/" />;
}
