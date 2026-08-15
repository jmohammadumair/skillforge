sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "skillforge/ui/model/api"
], function (Controller, JSONModel, MessageBox, MessageToast, api) {
    "use strict";

    return Controller.extend("skillforge.ui.controller.EmployeeList", {
        onInit: function () {
            var oViewModel = new JSONModel({
                employees: [],
                filteredEmployees: [],
                allSkills: [],
                dialog: {}
            });
            this.getView().setModel(oViewModel, "view");
            this.loadEmployees();
        },

        loadEmployees: function () {
            var oView = this.getView();
            oView.setBusy(true);

            return Promise.all([
                api.get("Employees?$expand=skills($expand=skill)"),
                api.get("Skills")
            ]).then(function (aResults) {
                var oModel = oView.getModel("view");
                oModel.setProperty("/employees", aResults[0]);
                oModel.setProperty("/filteredEmployees", aResults[0]);
                oModel.setProperty("/allSkills", aResults[1]);
            }).catch(function (oError) {
                MessageBox.error("Could not load employees: " + oError.message);
            }).finally(function () {
                oView.setBusy(false);
            });
        },

        onSearch: function (oEvent) {
            var sQuery = (oEvent.getParameter("newValue") || "").toLowerCase();
            var oModel = this.getView().getModel("view");
            var aAll = oModel.getProperty("/employees");

            var aFiltered = !sQuery ? aAll : aAll.filter(function (e) {
                return (e.name || "").toLowerCase().indexOf(sQuery) > -1 ||
                    (e.email || "").toLowerCase().indexOf(sQuery) > -1;
            });
            oModel.setProperty("/filteredEmployees", aFiltered);
        },

        onAddEmployee: function () {
            this.getView().getModel("view").setProperty("/dialog", {
                mode: "add",
                title: "Add Employee",
                name: "",
                email: "",
                experience: 0,
                skillIDs: [],
                skillProficiencies: [],
                existingSkillRows: []
            });
            this.byId("employeeDialog").open();
        },

        onEditEmployee: function (oEvent) {
            var oRow = oEvent.getSource().getBindingContext("view").getObject();
            var aSkills = oRow.skills || [];

            this.getView().getModel("view").setProperty("/dialog", {
                mode: "edit",
                employeeID: oRow.ID,
                title: "Edit Employee",
                name: oRow.name,
                email: oRow.email,
                experience: oRow.experience,
                skillIDs: aSkills.map(function (s) { return s.skill_ID; }),
                skillProficiencies: aSkills.map(function (s) {
                    return { skillID: s.skill_ID, skillName: s.skill ? s.skill.name : "", proficiency: s.proficiency };
                }),
                existingSkillRows: aSkills.map(function (s) {
                    return { ID: s.ID, skillID: s.skill_ID, proficiency: s.proficiency };
                })
            });
            this.byId("employeeDialog").open();
        },

        onSkillsSelectionChange: function (oEvent) {
            var aSelectedKeys = oEvent.getSource().getSelectedKeys();
            var oModel = this.getView().getModel("view");
            var aExisting = oModel.getProperty("/dialog/skillProficiencies") || [];
            var aAllSkills = oModel.getProperty("/allSkills") || [];

            var aNext = aSelectedKeys.map(function (sID) {
                var oFound = aExisting.find(function (r) { return r.skillID === sID; });
                if (oFound) { return oFound; }
                var oSkill = aAllSkills.find(function (s) { return s.ID === sID; });
                return { skillID: sID, skillName: oSkill ? oSkill.name : "", proficiency: 3 };
            });
            oModel.setProperty("/dialog/skillProficiencies", aNext);
        },

        onSaveEmployee: function () {
            var oModel = this.getView().getModel("view");
            var oDialog = oModel.getProperty("/dialog");
            var that = this;

            if (!oDialog.name || !oDialog.email) {
                MessageBox.warning("Name and email are required.");
                return;
            }

            var oPayload = {
                name: oDialog.name,
                email: oDialog.email,
                experience: Number(oDialog.experience) || 0
            };

            var pSave = oDialog.mode === "add"
                ? api.createAndActivate("Employees", oPayload).then(function (oEmp) {
                    return that._syncSkills(oEmp.ID, oDialog.skillProficiencies, []);
                })
                : api.updateAndActivate("Employees", oDialog.employeeID, oPayload).then(function () {
                    return that._syncSkills(oDialog.employeeID, oDialog.skillProficiencies, oDialog.existingSkillRows);
                });

            pSave.then(function () {
                MessageToast.show("Employee saved");
                that.onCloseEmployeeDialog();
                that.loadEmployees();
            }).catch(function (oError) {
                MessageBox.error(oError.message);
            });
        },

        _syncSkills: function (sEmployeeID, aDesired, aExisting) {
            var aPromises = [];

            aExisting.forEach(function (oExisting) {
                var bStillWanted = aDesired.some(function (d) { return d.skillID === oExisting.skillID; });
                if (!bStillWanted) {
                    aPromises.push(api.remove("EmployeeSkills", oExisting.ID));
                }
            });

            aDesired.forEach(function (oDesired) {
                var oMatch = aExisting.find(function (e) { return e.skillID === oDesired.skillID; });
                if (!oMatch) {
                    aPromises.push(api.createAndActivate("EmployeeSkills", {
                        employee_ID: sEmployeeID,
                        skill_ID: oDesired.skillID,
                        proficiency: oDesired.proficiency
                    }));
                } else if (oMatch.proficiency !== oDesired.proficiency) {
                    aPromises.push(api.updateAndActivate("EmployeeSkills", oMatch.ID, {
                        proficiency: oDesired.proficiency
                    }));
                }
            });

            return Promise.all(aPromises);
        },

        onDeleteEmployee: function (oEvent) {
            var oRow = oEvent.getSource().getBindingContext("view").getObject();
            var that = this;

            MessageBox.confirm("Delete employee \"" + oRow.name + "\"? This cannot be undone.", {
                title: "Confirm Deletion",
                onClose: function (sAction) {
                    if (sAction !== MessageBox.Action.OK) { return; }
                    api.remove("Employees", oRow.ID).then(function () {
                        MessageToast.show("Employee deleted");
                        that.loadEmployees();
                    }).catch(function (oError) {
                        MessageBox.error(oError.message);
                    });
                }
            });
        },

        onCloseEmployeeDialog: function () {
            this.byId("employeeDialog").close();
        },

        onExport: function () {
            var aEmployees = this.getView().getModel("view").getProperty("/filteredEmployees") || [];
            var aHeader = ["Name", "Email", "Experience (yrs)", "Allocation (%)", "Skills"];
            var aRows = aEmployees.map(function (e) {
                var sSkills = (e.skills || []).map(function (s) {
                    return s.skill ? s.skill.name + " (L" + s.proficiency + ")" : "";
                }).join("; ");
                return [e.name, e.email, e.experience, e.allocation, sSkills];
            });

            var sCsv = [aHeader].concat(aRows).map(function (aRow) {
                return aRow.map(function (v) {
                    return "\"" + String(v === undefined || v === null ? "" : v).replace(/"/g, "\"\"") + "\"";
                }).join(",");
            }).join("\r\n");

            var oBlob = new Blob([sCsv], { type: "text/csv;charset=utf-8;" });
            var sUrl = URL.createObjectURL(oBlob);
            var oLink = document.createElement("a");
            oLink.href = sUrl;
            oLink.download = "employees.csv";
            document.body.appendChild(oLink);
            oLink.click();
            document.body.removeChild(oLink);
            URL.revokeObjectURL(sUrl);
        }
    });
});
