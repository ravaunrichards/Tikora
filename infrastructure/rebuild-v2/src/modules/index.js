"use strict";
const {handleIdentity}=require("./identity");
const {handleSocial}=require("./social");
const {handleNotifications}=require("./notifications");
const {handleCommerce}=require("./commerce");
const {handleLive}=require("./live");
const {handleMedia}=require("./media");
const {handleMessaging}=require("./messaging");
const {handleModeration}=require("./moderation");
const {handleAdmin}=require("./admin");
const featureModules=Object.freeze({
 identity:handleIdentity,
 social:handleSocial,
 notifications:handleNotifications,
 commerce:handleCommerce,
 live:handleLive,
 media:handleMedia,
 messaging:handleMessaging,
 moderation:handleModeration,
 admin:handleAdmin
});
module.exports={featureModules};
