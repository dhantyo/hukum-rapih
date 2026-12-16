import { httpStatus } from "@solidjs/web";

import { ErrorPage } from "../components/error-page.tsx";

const NotFound = () => {
  httpStatus(404);

  return <ErrorPage kind="not-found" />;
};

export default NotFound;
