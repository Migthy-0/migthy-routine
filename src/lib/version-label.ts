// The header label "v1.3.0 | dic 2026". Month names are fixed here: no Date, timezone or ICU involved.
const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** `blockId` is `YYYY-MM-<slug>` (enforced by the routine validator). */
export function versionLabel(version: string, blockId: string) {
  const [year, mm] = blockId.split('-');
  const month = MONTHS[Number(mm) - 1];
  return {
    version: `v${version}`,
    month: `${month.slice(0, 3)} ${year}`,
    spoken: `Versión ${version}, rutina de ${month} de ${year}`,
  };
}
