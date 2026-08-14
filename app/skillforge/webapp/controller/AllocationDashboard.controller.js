sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function(Controller, JSONModel, Fragment, MessageBox, MessageToast) {
    "use strict";
    
    return Controller.extend("skillforge.ui.controller.AllocationDashboard", {
        onInit: function() {
            var oViewModel = new JSONModel({
                kpis: {
                    totalEmployees: 0,
                    activeProjects: 0,
                    utilizationRate: 0,
                    availableResources: 0,
                    utilizationColor: "Good"
                },
                allocations: [],
                projects: [],
                employees: []
            });
            this.getView().setModel(oViewModel, "dashboard");
            
            // Load data from OData service
            this.loadDashboardData();
        },
        
        loadDashboardData: function() {
            var that = this;
            
            // In production, use OData service
            // For demo, using mock data
            setTimeout(function() {
                var oData = {
                    kpis: {
                        totalEmployees: 45,
                        activeProjects: 12,
                        utilizationRate: 78.5,
                        availableResources: 8,
                        utilizationColor: "Good"
                    },
                    allocations: [
                        { employeeName: "John Doe", projectName: "E-Commerce Platform", percent: 75 },
                        { employeeName: "Jane Smith", projectName: "Mobile App", percent: 100 },
                        { employeeName: "Bob Johnson", projectName: "Cloud Migration", percent: 50 },
                        { employeeName: "Alice Brown", projectName: "E-Commerce Platform", percent: 100 },
                        { employeeName: "Charlie Wilson", projectName: "Data Analytics", percent: 30 }
                    ],
                    projects: [
                        { ID: "1", name: "E-Commerce Platform", client: "Tech Corp" },
                        { ID: "2", name: "Mobile App", client: "StartUp Inc" },
                        { ID: "3", name: "Cloud Migration", client: "Enterprise Ltd" }
                    ],
                    employees: [
                        { ID: "1", name: "John Doe", email: "john@example.com", allocation: 75 },
                        { ID: "2", name: "Jane Smith", email: "jane@example.com", allocation: 100 },
                        { ID: "3", name: "Bob Johnson", email: "bob@example.com", allocation: 50 }
                    ]
                };
                
                that.getView().getModel("dashboard").setData(oData);
                that.renderCharts(oData);
            }, 500);
        },
        
        renderCharts: function(data) {
            // Project allocation chart data
            var projectData = [];
            var projectMap = {};
            
            data.allocations.forEach(function(alloc) {
                if (!projectMap[alloc.projectName]) {
                    projectMap[alloc.projectName] = 0;
                }
                projectMap[alloc.projectName] += alloc.percent;
            });
            
            for (var project in projectMap) {
                projectData.push({
                    name: project,
                    allocation: projectMap[project]
                });
            }
            
            var oProjectChart = this.getView().byId("projectChart");
            if (oProjectChart) {
                var oProjectDataset = new sap.viz.ui5.data.FlattenedDataset({
                    dimensions: [{ name: "name", value: "{name}" }],
                    measures: [{ name: "allocation", value: "{allocation}" }],
                    data: { path: "/" }
                });
                
                var oProjectModel = new JSONModel(projectData);
                oProjectChart.setModel(oProjectModel);
                oProjectChart.setDataset(oProjectDataset);
            }
            
            // Utilization chart
            var utilizationData = data.allocations.map(function(alloc) {
                return {
                    employee: alloc.employeeName,
                    utilization: alloc.percent
                };
            });
            
            var oUtilChart = this.getView().byId("utilizationChart");
            if (oUtilChart) {
                var oUtilDataset = new sap.viz.ui5.data.FlattenedDataset({
                    dimensions: [{ name: "employee", value: "{employee}" }],
                    measures: [{ name: "utilization", value: "{utilization}" }],
                    data: { path: "/" }
                });
                
                var oUtilModel = new JSONModel(utilizationData);
                oUtilChart.setModel(oUtilModel);
                oUtilChart.setDataset(oUtilDataset);
            }
        },
        
        onEditAllocation: function(oEvent) {
            var oItem = oEvent.getSource().getParent().getParent().getBindingContext();
            if (!this._oAllocationDialog) {
                this._oAllocationDialog = sap.ui.xmlfragment(
                    "skillforge.ui.view.AllocationDialog",
                    this
                );
                this.getView().addDependent(this._oAllocationDialog);
            }
            
            // Populate dialog with data
            this._oAllocationDialog.open();
        },
        
        onDeleteAllocation: function(oEvent) {
            MessageBox.confirm("Are you sure you want to remove this allocation?", {
                title: "Confirm Deletion",
                onClose: function(sAction) {
                    if (sAction === "OK") {
                        MessageToast.show("Allocation removed successfully");
                        // Call CAP service action here
                    }
                }
            });
        },
        
        onSaveAllocation: function() {
            // Call allocateEmployee action
            var oData = {
                employeeID: this.byId("employeeSelect").getSelectedKey(),
                projectID: this.byId("projectSelect").getSelectedKey(),
                percent: parseInt(this.byId("percentSlider").getValue())
            };
            
            // Example of calling CAP action
            /*
            this.getOwnerComponent().getModel().callFunction("/allocateEmployee", {
                method: "POST",
                urlParameters: oData,
                success: function() {
                    MessageToast.show("Allocation saved successfully");
                    this.loadDashboardData();
                }.bind(this),
                error: function(oError) {
                    MessageBox.error("Error saving allocation: " + oError.message);
                }
            });
            */
            
            MessageToast.show("Allocation saved (demo mode)");
            this.onCloseDialog();
        },
        
        onCloseDialog: function() {
            if (this._oAllocationDialog) {
                this._oAllocationDialog.close();
            }
        }
    });
});