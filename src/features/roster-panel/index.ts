import { registerMenuItem, registerSidePanel } from "../registry";
import { exportRosterCsv, importRosterCsv } from "./csv";
import { RosterPanel } from "./RosterPanel";

registerSidePanel({ id: "roster", title: "Roster", order: 35, component: RosterPanel });
registerMenuItem({ id: "file-roster-import", menu: "file", order: 70, label: "Impor daftar performer (CSV)…", separatorBefore: true, run: () => void importRosterCsv() });
registerMenuItem({ id: "file-roster-export", menu: "file", order: 71, label: "Ekspor daftar performer (CSV)…", run: () => void exportRosterCsv() });
