declare module 'postgres-date' {
  // A number for 'infinity' and '-infinity', null for anything unparsable
  export default function parseDate(value: string): Date | number | null
}
