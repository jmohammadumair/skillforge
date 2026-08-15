sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "skillforge/ui/model/api"
], function (Controller, JSONModel, MessageBox, MessageToast, api) {
    "use strict";

    return Controller.extend("skillforge.ui.controller.ProjectList", {
        onInit: function () {
            var oViewModel = new JSONModel({
                projects: [],
                selectedProjectID: null,
                selectedProject: null,
                matchResults: null,
                allSkills: [],
                dialog: {},
                matchDialog: {}
            });
            this.getView().setModel(oViewModel, "view");
            this.loadProjects();
        },

        loadProjects: function () {
            var oView = this.getView();
            var oModel = oView.getModel("view");
            oView.setBusy(true);

            return Promise.all([
                api.get("Projects?$expand=requirements($expand=skill)"),
                api.get("Skills")
            ]).then(function (aResults) {
                oModel.setProperty("/projects", aResults[0]);
                oModel.setProperty("/allSkills", aResults[1]);

                var sSelectedID = oModel.getProperty("/selectedProjectID");
                var oSelected = sSelectedID ? aResults[0].find(function (p) { return p.ID === sSelectedID; }) : null;
                oModel.setProperty("/selectedProject", oSelected || null);
                oModel.setProperty("/selectedProjectID", oSelected ? oSelected.ID : null);
            }).catch(function (oError) {
                MessageBox.error("Could not load projects: " + oError.message);
            }).finally(function () {
                oView.setBusy(false);
            });
        },

        onProjectPress: function (oEvent) {
            var oRow = oEvent.getSource().getBindingContext("view").getObject();
            var oModel = this.getView().getModel("view");
            oModel.setProperty("/selectedProjectID", oRow.ID);
            oModel.setProperty("/selectedProject", oRow);
            oModel.setProperty("/matchResults", null);
        },

        onFindBestEmployees: function () {
            var oModel = this.getView().getModel("view");
            var sProjectID = oModel.getProperty("/selectedProjectID");
            if (!sProjectID) { return; }

            var oView = this.getView();
            oView.setBusy(true);

            return api.callBoundAction("Projects", { ID: sProjectID, IsActiveEntity: true }, "skill.findBestEmployees", {})
                .then(function (oResult) {
                    var aValue = (oResult && oResult.value) || [];
                    var aRanked = aValue.map(function (oMatch, i) {
                        var sModifier = i === 0 ? "" : (i === 1 ? "sfMatchCard--good" : "sfMatchCard--moderate");
                        return Object.assign({}, oMatch, {
                            rank: i,
                            cardClass: ("sfMatchCard " + sModifier).trim()
                        });
                    });
                    oModel.setProperty("/matchResults", aRanked);
                }).catch(function (oError) {
                    MessageBox.error("Matching failed: " + oError.message);
                }).finally(function () {
                    oView.setBusy(false);
                });
        },

        onAllocateMatch: function (oEvent) {
            var oRow = oEvent.getSource().getBindingContext("view").getObject();
            this.getView().getModel("view").setProperty("/matchDialog", {
                employeeID: oRow.employeeID,
                employeeName: oRow.employee,
                projectID: this.getView().getModel("view").getProperty("/selectedProjectID"),
                percent: Math.min(50, oRow.availability)
            });
            this.byId("matchAllocateDialog").open();
        },

        onConfirmAllocateMatch: function () {
            var oModel = this.getView().getModel("view");
            var oDialog = oModel.getProperty("/matchDialog");
            var that = this;

            api.callAction("allocateEmployee", {
                employeeID: oDialog.employeeID,
                projectID: oDialog.projectID,
                percent: oDialog.percent
            }).then(function () {
                MessageToast.show("Allocated " + oDialog.employeeName);
                that.onCloseMatchDialog();
                return that.onFindBestEmployees();
            }).catch(function (oError) {
                MessageBox.error(oError.message);
            });
        },

        onCloseMatchDialog: function () {
            this.byId("matchAllocateDialog").close();
        },

        onAddProject: function () {
            this.getView().getModel("view").setProperty("/dialog", {
                mode: "add",
                title: "Add Project",
                name: "",
                client: "",
                priority: 3,
                skillIDs: [],
                requirements: [],
                existingRequirementRows: []
            });
            this.byId("projectDialog").open();
        },

        onEditProject: function () {
            var oModel = this.getView().getModel("view");
            var oProject = oModel.getProperty("/selectedProject");
            if (!oProject) { return; }
            var aRequirements = oProject.requirements || [];

            oModel.setProperty("/dialog", {
                mode: "edit",
                projectID: oProject.ID,
                title: "Edit Project",
                name: oProject.name,
                client: oProject.client,
                priority: oProject.priority,
                skillIDs: aRequirements.map(function (r) { return r.skill_ID; }),
                requirements: aRequirements.map(function (r) {
                    return { skillID: r.skill_ID, skillName: r.skill ? r.skill.name : "", requiredLevel: r.requiredLevel, weight: r.weight };
                }),
                existingRequirementRows: aRequirements.map(function (r) {
                    return { ID: r.ID, skillID: r.skill_ID, requiredLevel: r.requiredLevel, weight: r.weight };
                })
            });
            this.byId("projectDialog").open();
        },

        onRequirementSkillsChange: function (oEvent) {
            var aSelectedKeys = oEvent.getSource().getSelectedKeys();
            var oModel = this.getView().getModel("view");
            var aExisting = oModel.getProperty("/dialog/requirements") || [];
            var aAllSkills = oModel.getProperty("/allSkills") || [];

            var aNext = aSelectedKeys.map(function (sID) {
                var oFound = aExisting.find(function (r) { return r.skillID === sID; });
                if (oFound) { return oFound; }
                var oSkill = aAllSkills.find(function (s) { return s.ID === sID; });
                return { skillID: sID, skillName: oSkill ? oSkill.name : "", requiredLevel: 3, weight: 1 };
            });
            oModel.setProperty("/dialog/requirements", aNext);
        },

        onSaveProject: function () {
            var oModel = this.getView().getModel("view");
            var oDialog = oModel.getProperty("/dialog");
            var that = this;

            if (!oDialog.name || !oDialog.client) {
                MessageBox.warning("Project name and client are required.");
                return;
            }

            var oPayload = {
                name: oDialog.name,
                client: oDialog.client,
                priority: Number(oDialog.priority) || 1
            };

            var pSave = oDialog.mode === "add"
                ? api.createAndActivate("Projects", oPayload).then(function (oProj) {
                    return that._syncRequirements(oProj.ID, oDialog.requirements, []);
                })
                : api.updateAndActivate("Projects", oDialog.projectID, oPayload).then(function () {
                    return that._syncRequirements(oDialog.projectID, oDialog.requirements, oDialog.existingRequirementRows);
                });

            pSave.then(function () {
                MessageToast.show("Project saved");
                that.onCloseProjectDialog();
                that.loadProjects();
            }).catch(function (oError) {
                MessageBox.error(oError.message);
            });
        },

        _syncRequirements: function (sProjectID, aDesired, aExisting) {
            var aPromises = [];

            aExisting.forEach(function (oExisting) {
                var bStillWanted = aDesired.some(function (d) { return d.skillID === oExisting.skillID; });
                if (!bStillWanted) {
                    aPromises.push(api.remove("ProjectRequirements", oExisting.ID));
                }
            });

            aDesired.forEach(function (oDesired) {
                var oMatch = aExisting.find(function (e) { return e.skillID === oDesired.skillID; });
                if (!oMatch) {
                    aPromises.push(api.createAndActivate("ProjectRequirements", {
                        project_ID: sProjectID,
                        skill_ID: oDesired.skillID,
                        requiredLevel: oDesired.requiredLevel,
                        weight: oDesired.weight
                    }));
                } else if (oMatch.requiredLevel !== oDesired.requiredLevel || oMatch.weight !== oDesired.weight) {
                    aPromises.push(api.updateAndActivate("ProjectRequirements", oMatch.ID, {
                        requiredLevel: oDesired.requiredLevel,
                        weight: oDesired.weight
                    }));
                }
            });

            return Promise.all(aPromises);
        },

        onDeleteProject: function () {
            var oModel = this.getView().getModel("view");
            var oProject = oModel.getProperty("/selectedProject");
            if (!oProject) { return; }
            var that = this;

            MessageBox.confirm("Delete project \"" + oProject.name + "\"? This cannot be undone.", {
                title: "Confirm Deletion",
                onClose: function (sAction) {
                    if (sAction !== MessageBox.Action.OK) { return; }
                    api.remove("Projects", oProject.ID).then(function () {
                        MessageToast.show("Project deleted");
                        oModel.setProperty("/selectedProjectID", null);
                        oModel.setProperty("/selectedProject", null);
                        oModel.setProperty("/matchResults", null);
                        that.loadProjects();
                    }).catch(function (oError) {
                        MessageBox.error(oError.message);
                    });
                }
            });
        },

        onCloseProjectDialog: function () {
            this.byId("projectDialog").close();
        }
    });
});
