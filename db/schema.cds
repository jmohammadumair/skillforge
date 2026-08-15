namespace skillforge;

entity Employees {
    key ID         : UUID;
        name       : String(100);
        email      : String(100);
        experience : Integer;
        allocation : Integer;
        skills     : Association to many EmployeeSkills on skills.employee = $self;
}

entity Skills {
    key ID   : UUID;
        name : String(100);
}

entity EmployeeSkills {
    key ID          : UUID;
        employee    : Association to Employees;
        skill       : Association to Skills;
        proficiency : Integer; //Level to 1 to 5
}

entity Projects {
    key ID     : UUID;
        name   : String(100);
        client : String(150);
        priority : Integer;
        requirements : Association to many ProjectRequirements on requirements.project = $self;
}

entity ProjectRequirements {
    key ID            : UUID;
        project       : Association to Projects;
        skill         : Association to Skills;
        requiredLevel : Integer; //Level to 1 to 5
        weight        : Integer; //This will allow us to determine what is the weightage for particular project
}

entity Allocations {

    key ID       : UUID;
        employee : Association to Employees;
        project  : Association to Projects;
        percent  : Integer;
}
