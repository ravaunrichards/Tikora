"use strict";
const {handleIdentity}=require("./modules/identity");
const {handleSocial}=require("./modules/social");
const {handleNotifications}=require("./modules/notifications");
const {handleCommerce}=require("./modules/commerce");
const {handleLive}=require("./modules/live");
const {handleMedia}=require("./modules/media");
const {handleMessaging}=require("./modules/messaging");
const {handleModeration}=require("./modules/moderation");
const {handleAdmin}=require("./modules/admin");
const featureModules=Object.freeze({
 identity:handleIdentity,
 social:handleSocial,
 notifications:handleNotifications,
 commerce:handleCommerce,
 live:handleLive,
 media:handleMedia,
 messaging:handleMessaging,
 moderation:handleModeration,
 admin:handleAdmin,
});
module.exports={featureModules};
