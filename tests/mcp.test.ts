import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/** Without the browser: that the server starts, says what it can do and refuses what it cannot. */
describe('the MCP server of the Lab', () => {
  const client = new Client({ name: 'test', version: '1.0.0' });
  beforeAll(() => client.connect(new StdioClientTransport({ command: 'node', args: ['tools/lab-mcp/server.mjs'] })));
  afterAll(() => client.close());

  it('offers its tools', async () => {
    const { tools } = await client.listTools();
    expect(tools.map(({ name }) => name).sort()).toEqual(['lab_compare', 'lab_lineup', 'lab_list', 'lab_measure', 'lab_picture', 'lab_tour']);
  });

  it('says what a comparison lacks', async () => {
    const unknown = await client.callTool({ name: 'lab_compare', arguments: { kept: 'nothing' } });
    const empty = await client.callTool({ name: 'lab_compare', arguments: {} });
    expect([unknown.isError, empty.isError]).toEqual([true, true]);
    expect(JSON.stringify(unknown.content)).toContain('No picture is kept');
  });
});
