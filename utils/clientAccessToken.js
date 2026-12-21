const config = require('../config.json');
const axios = require('axios');

// Request a new token a bit before the current one expires
const EXPIRY_MARGIN_SECONDS = 60;

let cachedToken = null;
let cachedTokenExpiresAt = 0;
let pendingTokenRequest = null;

const isEnabled = () => Boolean(config.oauth && config.oauth.clientId);

/**
  * @desc requests a client access token with the client credentials grant, or returns the cached one
  * @returns {Promise<string|null>} the token, or null when no client is configured
*/

const getToken = () => {
  if (!isEnabled()) {
    return Promise.resolve(null);
  }

  if (cachedToken && Date.now() < cachedTokenExpiresAt) {
    return Promise.resolve(cachedToken);
  }

  // Writes that arrive while a token is being requested wait for that same request
  if (pendingTokenRequest) {
    return pendingTokenRequest;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.oauth.clientId,
    client_secret: config.oauth.clientSecret,
  }).toString();

  pendingTokenRequest = axios
    .post(config.oauth.tokenUrl, body, {
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    })
    .then(response => {
      cachedToken = response.data.access_token;
      cachedTokenExpiresAt = Date.now() + (response.data.expires_in - EXPIRY_MARGIN_SECONDS) * 1000;
      pendingTokenRequest = null;
      return cachedToken;
    }, error => {
      pendingTokenRequest = null;
      throw error;
    });

  return pendingTokenRequest;
};

const clearToken = () => {
  cachedToken = null;
  cachedTokenExpiresAt = 0;
  pendingTokenRequest = null;
};

const send = (requestConfig) => getToken().then(token => {
  const headers = Object.assign({}, requestConfig.headers);
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }
  return axios(Object.assign({}, requestConfig, { headers }));
});

/**
  * @desc sends a request with a client access token, and retries once with a new token after a 401
  * @param {object} requestConfig - axios request config
  * @returns {Promise}
*/

const sendWithToken = (requestConfig) => send(requestConfig).catch(error => {
  if (isEnabled() && error.response && error.response.status === 401) {
    clearToken();
    return send(requestConfig);
  }
  throw error;
});

module.exports = { getToken, clearToken, sendWithToken };
