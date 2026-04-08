import Table from 'cli-table3';

export function makeTable(headers: string[], colWidths?: number[]): Table.Table {
  return new Table({
    head: headers,
    style: { head: ['cyan'], border: ['gray'] },
    ...(colWidths ? { colWidths } : {}),
  });
}
