import { startIdleBean } from "./presentation/idle-bean";
import "./presentation/idle-bean.css";

startIdleBean();

if (import.meta.env.DEV)
  void import("./presentation/charm-dev-control").then(({ startCharmDevControl }) =>
    startCharmDevControl(),
  );
