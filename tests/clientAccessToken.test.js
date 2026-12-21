jest.mock('axios');
jest.mock('../config.json', () => ({
  api: 'https://io.example.com',
  oauth: {
    tokenUrl: 'https://account.example.com/realms/uitid/protocol/openid-connect/token',
    clientId: 'articlelinker',
    clientSecret: 'secret',
  },
}));

const axios = require('axios');
const config = require('../config.json');
const { getToken, clearToken, sendWithToken } = require('../utils/clientAccessToken');

const tokenResponse = (token) => Promise.resolve({ data: { access_token: token, expires_in: 300 } });

describe('clientAccessToken: send writes with a client access token', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    clearToken();
    config.oauth.clientId = 'articlelinker';
  });

  test('requests a token with the client credentials grant', () => {
    axios.post.mockReturnValueOnce(tokenResponse('token-1'));

    return getToken().then(token => {
      expect(token).toEqual('token-1');
      expect(axios.post).toHaveBeenCalledWith(
        'https://account.example.com/realms/uitid/protocol/openid-connect/token',
        'grant_type=client_credentials&client_id=articlelinker&client_secret=secret',
        { headers: { 'content-type': 'application/x-www-form-urlencoded' } }
      );
    });
  });

  test('reuses the token until it expires', () => {
    axios.post.mockReturnValueOnce(tokenResponse('token-1'));

    return getToken()
      .then(() => getToken())
      .then(token => {
        expect(token).toEqual('token-1');
        expect(axios.post).toHaveBeenCalledTimes(1);
      });
  });

  test('requests one token for writes that arrive at the same time', () => {
    axios.post.mockReturnValueOnce(tokenResponse('token-1'));

    return Promise.all([getToken(), getToken()]).then(tokens => {
      expect(tokens).toEqual(['token-1', 'token-1']);
      expect(axios.post).toHaveBeenCalledTimes(1);
    });
  });

  test('requests a new token after a failed token request', () => {
    axios.post
      .mockReturnValueOnce(Promise.reject(new Error('Keycloak down')))
      .mockReturnValueOnce(tokenResponse('token-1'));

    return getToken()
      .catch(() => getToken())
      .then(token => {
        expect(token).toEqual('token-1');
        expect(axios.post).toHaveBeenCalledTimes(2);
      });
  });

  test('sends the token as a bearer token', () => {
    axios.post.mockReturnValueOnce(tokenResponse('token-1'));
    axios.mockReturnValueOnce(Promise.resolve({ status: 201 }));

    return sendWithToken({ method: 'post', url: 'https://io.example.com/news_articles', headers: { 'content-type': 'application/json' } })
      .then(() => {
        expect(axios).toHaveBeenCalledWith({
          method: 'post',
          url: 'https://io.example.com/news_articles',
          headers: { 'content-type': 'application/json', authorization: 'Bearer token-1' },
        });
      });
  });

  test('retries once with a new token after a 401', () => {
    axios.post
      .mockReturnValueOnce(tokenResponse('expired-token'))
      .mockReturnValueOnce(tokenResponse('token-2'));
    axios
      .mockReturnValueOnce(Promise.reject({ response: { status: 401 } }))
      .mockReturnValueOnce(Promise.resolve({ status: 200 }));

    return sendWithToken({ method: 'put', url: 'https://io.example.com/news_articles/1' })
      .then(() => {
        expect(axios).toHaveBeenCalledTimes(2);
        expect(axios.mock.calls[1][0].headers.authorization).toEqual('Bearer token-2');
      });
  });

  test('does not retry after a 403', () => {
    expect.assertions(2);
    axios.post.mockReturnValueOnce(tokenResponse('token-1'));
    axios.mockReturnValueOnce(Promise.reject({ response: { status: 403 } }));

    return sendWithToken({ method: 'put', url: 'https://io.example.com/news_articles/1' })
      .catch(error => {
        expect(error.response.status).toEqual(403);
        expect(axios).toHaveBeenCalledTimes(1);
      });
  });

  test('sends no token when no client is configured', () => {
    config.oauth.clientId = '';
    axios.mockReturnValueOnce(Promise.resolve({ status: 201 }));

    return sendWithToken({ method: 'post', url: 'https://io.example.com/news_articles' })
      .then(() => {
        expect(axios.post).not.toHaveBeenCalled();
        expect(axios.mock.calls[0][0].headers.authorization).toBeUndefined();
      });
  });
});
