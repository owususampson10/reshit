import { Redirect } from "expo-router";

/** A broken or old link goes home. New users then land on Welcome. */
export default function NotFound() {
  return <Redirect href="/" />;
}
