sap.ui.define([
    "sap/fe/test/JourneyRunner",
	"allocationui/test/integration/pages/AllocationsList",
	"allocationui/test/integration/pages/AllocationsObjectPage"
], function (JourneyRunner, AllocationsList, AllocationsObjectPage) {
    'use strict';

    var runner = new JourneyRunner({
        launchUrl: sap.ui.require.toUrl('allocationui') + '/test/flp.html#app-preview',
        pages: {
			onTheAllocationsList: AllocationsList,
			onTheAllocationsObjectPage: AllocationsObjectPage
        },
        async: true
    });

    return runner;
});

