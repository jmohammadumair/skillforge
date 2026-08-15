using {skillforge as db} from '../db/schema';

type MatchResult {
  employeeID   : UUID;
  employee     : String;
  score        : Decimal(6,1);
  experience   : Integer;
  availability : Integer;
}

service skill {

  @odata.draft.enabled
  entity Employees           as projection on db.Employees;

  @odata.draft.enabled
  entity Skills              as projection on db.Skills;

  @odata.draft.enabled
  entity EmployeeSkills      as projection on db.EmployeeSkills;

  @odata.draft.enabled
  entity ProjectRequirements as projection on db.ProjectRequirements;

  @odata.draft.enabled
  entity Allocations         as projection on db.Allocations;

  @odata.draft.enabled
  entity Projects            as projection on db.Projects
    actions {
      action findBestEmployees() returns many MatchResult;
    };

  action allocateEmployee(employeeID: UUID,
                          projectID: UUID,
                          percent: Integer);

  action deallocateEmployee(employeeID: UUID,
                            projectID: UUID,
                            percent: Integer);

}
