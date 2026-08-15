sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/table/Column",
    "sap/m/ObjectStatus",
    "sap/m/Label",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "skillforge/ui/model/api"
], function (Controller, JSONModel, Column, ObjectStatus, Label, MessageBox, MessageToast, api) {
    "use strict";

    return Controller.extend("skillforge.ui.controller.SkillMatrix", {
        onInit: function () {
            this._aDynamicColumns = [];
            this.getView().setModel(new JSONModel({ matrixRows: [], skills: [] }), "view");
            this.loadMatrix();
        },

        loadMatrix: function () {
            var oView = this.getView();
            var oModel = oView.getModel("view");
            oView.setBusy(true);

            return Promise.all([
                api.get("Employees?$expand=skills"),
                api.get("Skills")
            ]).then(function (aResults) {
                var aEmployees = aResults[0];
                var aSkills = aResults[1];

                var aMatrixRows = aEmployees.map(function (oEmp) {
                    var oBySkill = {};
                    (oEmp.skills || []).forEach(function (s) {
                        oBySkill[s.skill_ID] = s.proficiency;
                    });
                    return { employeeID: oEmp.ID, employeeName: oEmp.name, bySkill: oBySkill };
                });

                oModel.setProperty("/skills", aSkills);
                oModel.setProperty("/matrixRows", aMatrixRows);
                this._rebuildColumns(aSkills);
            }.bind(this)).catch(function (oError) {
                MessageBox.error("Could not load the skill matrix: " + oError.message);
            }).finally(function () {
                oView.setBusy(false);
            });
        },

        _rebuildColumns: function (aSkills) {
            var oTable = this.byId("matrixTable");

            this._aDynamicColumns.forEach(function (oColumn) {
                oTable.removeColumn(oColumn);
                oColumn.destroy();
            });
            this._aDynamicColumns = [];

            aSkills.forEach(function (oSkill) {
                var sSkillID = oSkill.ID;
                var oColumn = new Column({
                    width: "7rem",
                    hAlign: "Center",
                    label: new Label({ text: oSkill.name }),
                    template: new ObjectStatus({
                        text: {
                            path: "view>bySkill",
                            formatter: function (oBySkill) {
                                var v = oBySkill && oBySkill[sSkillID];
                                return v ? String(v) : "–";
                            }
                        },
                        state: {
                            path: "view>bySkill",
                            formatter: function (oBySkill) {
                                var v = oBySkill && oBySkill[sSkillID];
                                if (!v) { return "None"; }
                                if (v >= 4) { return "Success"; }
                                if (v >= 3) { return "Warning"; }
                                return "Error";
                            }
                        }
                    })
                });
                oTable.addColumn(oColumn);
                this._aDynamicColumns.push(oColumn);
            }, this);
        },

        onAddSkill: function () {
            this.byId("newSkillName").setValue("");
            this.byId("skillDialog").open();
        },

        onSaveSkill: function () {
            var sName = this.byId("newSkillName").getValue().trim();
            if (!sName) {
                MessageBox.warning("Enter a skill name.");
                return;
            }
            var that = this;
            api.createAndActivate("Skills", { name: sName }).then(function () {
                MessageToast.show("Skill added");
                that.onCloseSkillDialog();
                that.loadMatrix();
            }).catch(function (oError) {
                MessageBox.error(oError.message);
            });
        },

        onCloseSkillDialog: function () {
            this.byId("skillDialog").close();
        }
    });
});
