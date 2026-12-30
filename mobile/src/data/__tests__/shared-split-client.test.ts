import { joinShare, listShared } from '../sharedSplit';

jest.mock('@/sync/SyncProvider', () => ({ apiBaseUrl: () => 'https://api.test' }));

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

function respond(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce({ ok: status >= 200 && status < 300, status, json: async () => body });
}

it('sends the sign-in token and returns the joined groups', async () => {
  respond(200, { groups: [{ shareId: 's1', ownerLabel: 'Priya', groupName: 'Goa' }] });
  const groups = await listShared('token-1');
  expect(groups).toEqual([{ shareId: 's1', ownerLabel: 'Priya', groupName: 'Goa' }]);
  expect(fetchMock).toHaveBeenCalledWith(
    'https://api.test/api/split/shared',
    expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer token-1' }) }),
  );
});

it('shows the server message when a code does not match', async () => {
  respond(404, { error: 'No shared group has that code.' });
  await expect(joinShare('token-1', 'ABCD2345')).rejects.toThrow('No shared group has that code.');
});

it('explains a missing connection instead of a raw error', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
  await expect(listShared('token-1')).rejects.toThrow('Needs an internet connection');
});
