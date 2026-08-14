using skill as service from '../../srv/service';

annotate service.Projects with @(
    UI.FieldGroup #GeneratedGroup : {
        $Type : 'UI.FieldGroupType',
        Data : [
            {
                $Type : 'UI.DataField',
                Label : 'name',
                Value : name,
            },
            {
                $Type : 'UI.DataField',
                Label : 'client',
                Value : client,
            },
            {
                $Type : 'UI.DataField',
                Label : 'priority',
                Value : priority,
            },
        ],
    },

    UI.Facets : [
        {
            $Type : 'UI.ReferenceFacet',
            ID : 'GeneratedFacet1',
            Label : 'General Information',
            Target : '@UI.FieldGroup#GeneratedGroup',
        },
    ],

    UI.LineItem : [
        {
            $Type : 'UI.DataField',
            Label : 'name',
            Value : name,
        },
        {
            $Type : 'UI.DataField',
            Label : 'client',
            Value : client,
        },
        {
            $Type : 'UI.DataField',
            Label : 'priority',
            Value : priority,
        },

        {
            $Type: 'UI.DataFieldForAction',
            Action: 'service.findBestEmployees',
            Label: 'Find Best Employees'
        }
    ]
);