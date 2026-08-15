sap.ui.define([], function () {
    "use strict";

    var BASE = "/odata/v4/skill/";

    function keyLiteral(v) {
        return typeof v === "string" ? "'" + v.replace(/'/g, "''") + "'" : v;
    }

    function keyPredicate(mKeys) {
        return "(" + Object.keys(mKeys).map(function (k) {
            return k + "=" + keyLiteral(mKeys[k]);
        }).join(",") + ")";
    }

    function request(sMethod, sPath, oBody) {
        return fetch(BASE + sPath, {
            method: sMethod,
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: oBody !== undefined ? JSON.stringify(oBody) : undefined
        }).then(function (oResponse) {
            if (oResponse.status === 204) {
                return null;
            }
            return oResponse.text().then(function (sText) {
                var oData = sText ? JSON.parse(sText) : null;
                if (!oResponse.ok) {
                    var sMessage = (oData && oData.error && oData.error.message) || oResponse.statusText;
                    throw new Error(sMessage);
                }
                return oData;
            });
        });
    }

    return {
        /** GET an OData resource path (relative to the service root). */
        get: function (sPath) {
            return request("GET", sPath).then(function (oData) {
                return oData && oData.value !== undefined ? oData.value : oData;
            });
        },

        /** Call an unbound action at the service root, e.g. "allocateEmployee". */
        callAction: function (sActionName, oParams) {
            return request("POST", sActionName, oParams || {});
        },

        /** Call a bound action, e.g. callBoundAction("Projects", {ID, IsActiveEntity:true}, "skill.findBestEmployees") */
        callBoundAction: function (sEntitySet, mKeys, sActionName, oParams) {
            return request("POST", sEntitySet + keyPredicate(mKeys) + "/" + sActionName, oParams || {});
        },

        /**
         * Create a new record on a draft-enabled entity set and immediately activate it,
         * returning the final active record.
         */
        createAndActivate: function (sEntitySet, oPayload) {
            return request("POST", sEntitySet, oPayload).then(function (oDraft) {
                return request("POST", sEntitySet + keyPredicate({ ID: oDraft.ID, IsActiveEntity: false }) + "/draftActivate", {});
            });
        },

        /**
         * Edit an existing active record on a draft-enabled entity set: opens a draft,
         * patches it, then activates it again.
         */
        updateAndActivate: function (sEntitySet, sID, oPayload) {
            return request("POST", sEntitySet + keyPredicate({ ID: sID, IsActiveEntity: true }) + "/draftEdit", {}).then(function () {
                return request("PATCH", sEntitySet + keyPredicate({ ID: sID, IsActiveEntity: false }), oPayload);
            }).then(function () {
                return request("POST", sEntitySet + keyPredicate({ ID: sID, IsActiveEntity: false }) + "/draftActivate", {});
            });
        },

        /** Delete the active record of a draft-enabled entity set. */
        remove: function (sEntitySet, sID) {
            return request("DELETE", sEntitySet + keyPredicate({ ID: sID, IsActiveEntity: true }));
        }
    };
});
