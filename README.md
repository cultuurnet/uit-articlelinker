# UIT-Articlelinker

## 1. Getting started

Clone the repo

```
$ git clone git@bitbucket.org:cultuurnet/uit-articlelinker.git
```

## 2. Install dependencies

```
$ npm install
```

## 3. Run project

The project is a small [express](https://expressjs.com/) app.

Run the project via the following command: 

```
$ npm start
```

## 4. Run tests

Test are written with [jest](https://jestjs.io/en/)

Run tests via the following command:

```
$ npm test
```

## 5. Logging

For logging the requests and responses we use [morgan](https://github.com/expressjs/morgan)



## 6. Authentication

Creating and updating news articles needs a client access token with Entry API access. Set the client in `config.json`:

```json
"oauth": {
  "tokenUrl": "https://account-test.uitid.be/realms/uitid/protocol/openid-connect/token",
  "clientId": "YOUR_CLIENT_ID",
  "clientSecret": "YOUR_CLIENT_SECRET"
}
```

The token is cached until shortly before it expires. When `clientId` is empty, requests are sent without a token.
