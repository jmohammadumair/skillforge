sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox",
    "sap/m/MessageToast",
    "skillforge/ui/model/api"
], function (Controller, JSONModel, MessageBox, MessageToast, api) {
    "use strict";

    function valueColor(iPercent) {
        if (iPercent > 90) { return "Error"; }
        if (iPercent > 70) { return "Critical"; }
        return "Good";
    }

    return Controller.extend("skillforge.ui.controller.AllocationDashboard", {
        onInit: function () {
            var oViewModel = new JSONModel({
                kpis: {
                    totalEmployees: 0,
                    activeProjects: 0,
                    utilizationRate: 0,
                    availableResources: 0,
                    utilizationColor: "Good"
                },
                chartData: { byProject: [], byEmployee: [] },
                allocations: [],
                employees: [],
                projects: [],
                dialog: {}
            });
            this.getView().setModel(oViewModel, "view");
            this.loadDashboardData();
        },

        onRefresh: function () {
            this.loadDashboardData();
        },

        loadDashboardData: function () {
            var oView = this.getView();
            oView.setBusy(true);

            return Promise.all([
                api.get("Employees"),
                api.get("Projects"),
                api.get("Allocations?$expand=employee,project")
            ]).then(function (aResults) {
                var aEmployees = aResults[0];
                var aProjects = aResults[1];
                var aAllocations = aResults[2];

                var aActiveProjectIds = aAllocations
                    .filter(function (a) { return a.percent > 0; })
                    .map(function (a) { return a.project_ID; });
                var iActiveProjects = new Set(aActiveProjectIds).size;

                var iTotalAllocation = aEmployees.reduce(function (n, e) { return n + (e.allocation || 0); }, 0);
                var fUtilization = aEmployees.length ? Math.round((iTotalAllocation / aEmployees.length) * 10) / 10 : 0;

                var byProject = aProjects.map(function (p) {
                    var iSum = aAllocations
                        .filter(function (a) { return a.project_ID === p.ID; })
                        .reduce(function (n, a) { return n + a.percent; }, 0);
                    return { title: p.name, value: iSum, color: valueColor(iSum), displayValue: iSum + "%" };
                });

                var byEmployee = aEmployees.map(function (e) {
                    return { title: e.name, value: e.allocation || 0, color: valueColor(e.allocation || 0), displayValue: (e.allocation || 0) + "%" };
                });

                var aAllocationRows = aAllocations.map(function (a) {
                    return {
                        ID: a.ID,
                        employeeID: a.employee_ID,
                        employeeName: a.employee ? a.employee.name : "",
                        projectID: a.project_ID,
                        projectName: a.project ? a.project.name : "",
                        percent: a.percent
                    };
                });

                this.getView().getModel("view").setData({
                    kpis: {
                        totalEmployees: aEmployees.length,
                        activeProjects: iActiveProjects,
                        utilizationRate: fUtilization,
                        availableResources: aEmployees.filter(function (e) { return (e.allocation || 0) < 100; }).length,
                        utilizationColor: valueColor(fUtilization)
                    },
                    chartData: { byProject: byProject, byEmployee: byEmployee },
                    allocations: aAllocationRows,
                    employees: aEmployees,
                    projects: aProjects,
                    dialog: {}
                });
            }.bind(this)).catch(function (oError) {
                MessageBox.error("Could not load dashboard data: " + oError.message);
            }).finally(function () {
                oView.setBusy(false);
            });
        },

        onNavEmployees: function () {
            this.getOwnerComponent().getRouter().navTo("employees");
        },

        onNavProjects: function () {
            this.getOwnerComponent().getRouter().navTo("projects");
        },

        onAddAllocation: function () {
            this.getView().getModel("view").setProperty("/dialog", {
                mode: "add",
                title: "Add Allocation",
                employeeID: null,
                projectID: null,
                percent: 10,
                confirmText: "Allocate"
            });
            this.byId("allocationDialog").open();
        },

        onEditAllocation: function (oEvent) {
            var oRow = oEvent.getSource().getBindingContext("view").getObject();
            this.getView().getModel("view").setProperty("/dialog", {
                mode: "edit",
                title: "Adjust Allocation",
                allocationID: oRow.ID,
                employeeID: oRow.employeeID,
                employeeName: oRow.employeeName,
                projectID: oRow.projectID,
                projectName: oRow.projectName,
                percent: 10,
                direction: "add",
                confirmText: "Apply"
            });
            this.byId("allocationDialog").open();
        },

        onDeleteAllocation: function (oEvent) {
            var oRow = oEvent.getSource().getBindingContext("view").getObject();
            var that = this;

            MessageBox.confirm("Remove " + oRow.employeeName + "'s allocation to " + oRow.projectName + "?", {
                title: "Confirm Removal",
                onClose: function (sAction) {
                    if (sAction !== MessageBox.Action.OK) { return; }
                    api.callAction("deallocateEmployee", {
                        employeeID: oRow.employeeID,
                        projectID: oRow.projectID,
                        percent: oRow.percent
                    }).then(function () {
                        MessageToast.show("Allocation removed");
                        that.loadDashboardData();
                    }).catch(function (oError) {
                        MessageBox.error(oError.message);
                    });
                }
            });
        },

        onSaveAllocation: function () {
            var oDialog = this.getView().getModel("view").getProperty("/dialog");
            var that = this;

            if (!oDialog.percent || oDialog.percent < 1) {
                MessageBox.warning("Enter a percentage between 1 and 100.");
                return;
            }

            var pAction;
            if (oDialog.mode === "add") {
                if (!oDialog.employeeID || !oDialog.projectID) {
                    MessageBox.warning("Select both an employee and a project.");
                    return;
                }
                pAction = api.callAction("allocateEmployee", {
                    employeeID: oDialog.employeeID,
                    projectID: oDialog.projectID,
                    percent: oDialog.percent
                });
            } else {
                var sAction = oDialog.direction === "remove" ? "deallocateEmployee" : "allocateEmployee";
                pAction = api.callAction(sAction, {
                    employeeID: oDialog.employeeID,
                    projectID: oDialog.projectID,
                    percent: oDialog.percent
                });
            }

            pAction.then(function () {
                MessageToast.show("Allocation saved");
                that.onCloseDialog();
                that.loadDashboardData();
            }).catch(function (oError) {
                MessageBox.error(oError.message);
            });
        },

        onCloseDialog: function () {
            this.byId("allocationDialog").close();
        }
    });
});
