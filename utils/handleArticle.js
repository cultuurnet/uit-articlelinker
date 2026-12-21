const config = require('../config.json');
const axios = require('axios');
const { sendWithToken } = require('./clientAccessToken');

/**
  * @desc makes request to news_articles api 
  * @param {object} res - express res object
  * @param {string} cdbid - id of event
  * @param {string} url - original url of the article 
  * @param {object} meta - meta data (headline, text, url) of the article
*/

const handleArticle = (res, cdbid, meta) => {
    if(!meta.headline || !meta.url || !meta.text){
      res.message = `required meta tags are missing. headline: ${meta.headline}, url: ${meta.url}, text: ${meta.text}`;
      res.status(200).send(res.message);
      return;
    }
    const encodedUrl = encodeURI(meta.url);
    const newsArticleRequest = `${config.api}/news_articles?url=${encodedUrl}&about=${cdbid}`;

    axios.get(newsArticleRequest)
    .then(function (response) {
        // handle success
        const resData = response.data;
        if(resData["hydra:member"].length === 0) {
        // add article
        createArticle(res, cdbid, meta);
        } else {
        // update article
        const article = resData["hydra:member"][0];
        const existingId = article.id;
        const needToUpdate = isArticleChanged(article, meta);
            if(needToUpdate) {
              updateArticle(res, existingId, cdbid, meta);
            } else {
              res.message = `No need for update: ${existingId}`;
              res.status(200).send(res.message);
            }
        }
    })
    .catch(function (error) {
        // handle error
        res.message = `can't connect to api ${error}`;
        res.status(200).send(res.message);
    });
};

/**
  * @desc check if the article has changed
  * @param {object} article - the article as is
  * @param {object} meta - the scraped meta data
  * @returns {boolean}
*/

const isArticleChanged = (article, meta) => {
  return article.headline !== meta.headline || article.text !== meta.text || article.publisherLogo !== meta.favicon;
};

/**
  * @desc get the parameters for the request
  * @param {string} cdbid - id of event
  * @param {object} meta - object containing the meta data of the article
  * @returns {object}
*/

const getCuratorenApiParams = (cdbid, meta) => {
  let params = {
    "headline": meta.headline,
    "inLanguage": "nl",
    "text": meta.text,
    "about": cdbid,
    "publisher": meta.publisher,
    "url": meta.url
  };

  if (meta.favicon) { 
    params.publisherLogo = meta.favicon;
  }
  return params;
};

/**
  * @desc creates an article via the api
  * @param {object} res - express res object
  * @param {string} cdbid - id of event
  * @param {object} meta - meta data (headline, text, url) of the article
*/

const createArticle = (res, cdbid, meta) => {
    sendWithToken({
      method: 'post',
      headers: { 'content-type': 'application/json' },
      url: config.api + '/news_articles',
      data: getCuratorenApiParams(cdbid, meta)
    })
    .then( response => {
      res.message = `Created article`;
      res.status(200).send(res.message);
    })
    .catch( error => {
      res.message = `Error while creating article ${error}`;
      res.status(200).send();
    });
  };

/**
  * @desc updates an article via the api
  * @param {object} res - express res object
  * @param {string} id - existing id of the article
  * @param {string} cdbid - id of event
  * @param {object} meta - meta data (headline, text, url) of the article
*/

const updateArticle = (res, id, cdbid, meta) => {
    sendWithToken({
      method: 'put',
      headers: { 'content-type': 'application/json' },
      url: config.api + '/news_articles/' + id,
      data: getCuratorenApiParams(cdbid, meta)
    })
    .then( response => {
      res.message = `Updated article ${id}`;
      res.status(200).send(res.message);
    })
    .catch(error => {
      res.message = `Error while updating article ${id}: ${error}`;
      res.status(200).send(res.message);
    });
};



module.exports = handleArticle;