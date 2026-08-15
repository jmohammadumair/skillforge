sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Theming",
    "sap/m/MessageToast"
], (Controller, Theming, MessageToast) => {
    "use strict";

    return Controller.extend("skillforge.ui.controller.App", {
        onInit() {
            const oRouter = this.getOwnerComponent().getRouter();
            oRouter.attachRouteMatched(this._onRouteMatched, this);
        },

        _onRouteMatched(oEvent) {
            const sKey = oEvent.getParameter("name");
            this.byId("sideNav").setSelectedKey(sKey);
        },

        onNavSelect(oEvent) {
            const sKey = oEvent.getParameter("item").getKey();
            if (sKey === "settings") {
                this.onSettingsPress();
                this.byId("sideNav").setSelectedKey(this.getOwnerComponent().getRouter().getHashChanger().getHash().split("/")[0] || "dashboard");
                return;
            }
            this.getOwnerComponent().getRouter().navTo(sKey);
        },

        onToggleSideNav() {
            const oSideNav = this.byId("sideNav");
            oSideNav.setExpanded(!oSideNav.getExpanded());
        },

        onToggleTheme() {
            const sCurrent = Theming.getTheme();
            Theming.setTheme(sCurrent === "sap_horizon_dark" ? "sap_horizon" : "sap_horizon_dark");
        },

        onSettingsPress() {
            MessageToast.show("Settings coming soon");
        }
    });
});
