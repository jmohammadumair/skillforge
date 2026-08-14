sap.ui.define([
    "sap/ui/core/mvc/ControllerExtension"
], function (ControllerExtension) {
    "use strict";

    return ControllerExtension.extend("projectui.ext.controller.ListReportExt", {

        override: {
            onInit: function () {}
        },

        onFindBestEmployees: function () {

            const oTable = this.base.getView().byId("fe::table::Projects::LineItem");
            const aSelected = oTable.getSelectedContexts();

            if (!aSelected.length) {
                sap.m.MessageToast.show("Select a project first");
                return;
            }

            const projectID = aSelected[0].getProperty("ID");

            window.location.href =
                "/matching-ui/index.html?projectID=" + projectID;
        }

    });
});