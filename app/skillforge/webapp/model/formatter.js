sap.ui.define([], function () {
    "use strict";

    return {
        allocationState: function (iAllocation) {
            if (iAllocation > 90) { return "Error"; }
            if (iAllocation > 70) { return "Warning"; }
            return "Success";
        },

        allocationStatusText: function (iAllocation) {
            if (iAllocation >= 100) { return "Fully allocated"; }
            if (iAllocation > 0) { return "Partially allocated"; }
            return "Available";
        },

        priorityState: function (iPriority) {
            if (iPriority >= 4) { return "Error"; }
            if (iPriority >= 2) { return "Warning"; }
            return "Success";
        },

        priorityText: function (iPriority) {
            if (iPriority >= 4) { return "High priority"; }
            if (iPriority >= 2) { return "Medium priority"; }
            return "Low priority";
        },

        proficiencyState: function (iLevel) {
            if (iLevel >= 4) { return "Success"; }
            if (iLevel >= 3) { return "Warning"; }
            return "Error";
        },

        matchStrength: function (iRank) {
            if (iRank === 0) { return "Excellent Match"; }
            if (iRank === 1) { return "Good Match"; }
            return "Moderate Match";
        },

        matchStrengthState: function (iRank) {
            if (iRank === 0) { return "Success"; }
            if (iRank === 1) { return "Warning"; }
            return "None";
        }
    };
});
