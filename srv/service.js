const cds = require("@sap/cds");
const { SELECT } = require("@sap/cds/lib/ql/cds-ql");

module.exports = cds.service.impl(async function () {
  const {
    Employees,
    EmployeeSkills,
    ProjectRequirements,
    Projects,
    Allocations,
  } = this.entities;

  this.on("findBestEmployees", async (req) => {

    const projectID = req.params[0].ID
    const project = await SELECT.one.from(Projects).where({ ID: projectID });
    const priority = project?.priority || 1;

    // 1 get requirements
    const requirements = await SELECT.from(ProjectRequirements).where({
      project_ID: projectID,
    });

    if (!requirements.length) {
      return [];
    }

    // 2 get employee skills
    const employeeSkills = await SELECT.from(EmployeeSkills);

    // 3 get employees (for experience)
    const employees = await SELECT.from(Employees);

    const scores = {};

    // 4 loop requirements
    for (const reqSkill of requirements) {
      const matches = employeeSkills.filter(
        (e) => e.skill_ID === reqSkill.skill_ID,
      );

      for (const match of matches) {
        const emp = employees.find((e) => e.ID === match.employee_ID);

        if (!emp) continue;

        const weight = reqSkill.weight || 1;
        const experience = emp.experience || 0;
        const allocation = emp.allocation || 0;

        const availability = 100 - allocation;

        let score = 0;

        score += match.proficiency * weight;

        score += experience;

        score += availability / 10; // bonus if free

        score += priority * 2 

        score -= reqSkill.requiredLevel;

        if (!scores[match.employee_ID]) {
          scores[match.employee_ID] = 0;
        }

        scores[match.employee_ID] += score;
      }
    }

    // 5 filter low score
    const MIN_SCORE = 5;

    const filtered = Object.entries(scores).filter(
      ([id, score]) => score > MIN_SCORE,
    );

    // 6 sort
    const MAX_RESULTS = 3;

    const ranked = filtered
      .map(([employee_ID, score]) => ({ employee_ID, score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RESULTS);

    // 7 fetch names
    const result = [];

    for (const r of ranked) {
      const emp = employees.find((e) => e.ID === r.employee_ID);

      if (emp) {
        result.push({
          employeeID: emp.ID,
          employee: emp.name,
          score: Math.round(r.score * 10) / 10,
          experience: emp.experience || 0,
          availability: 100 - (emp.allocation || 0),
        });
      }
    }

    return result;
  });

  this.on("allocateEmployee", async (req) => {
    const { employeeID, projectID, percent } = req.data;

    // check employee
    const emp = await SELECT.one.from(Employees).where({ ID: employeeID });

    if (!emp) {
      req.error(404, "Employee not found");
    }

    // check project
    const proj = await SELECT.one.from(Projects).where({ ID: projectID });

    if (!proj) {
      req.error(404, "Project not found");
    }

    if (percent <= 0) {
      req.error(400, "Percent must be > 0");
    }

    const currentAllocation = emp.allocation || 0;

    // check existing allocation
    const existing = await SELECT.one.from(Allocations).where({
      employee_ID: employeeID,
      project_ID: projectID,
    });

    let newAllocation = currentAllocation + percent;

    if (newAllocation > 100) {
      req.error(400, "Allocation exceeds 100");
    }

    if (existing) {
      // update existing allocation
      const newPercent = existing.percent + percent;

      await UPDATE(Allocations)
        .set({ percent: newPercent })
        .where({ ID: existing.ID });
    } else {
      // insert new allocation
      await INSERT.into(Allocations).entries({
        ID: cds.utils.uuid(),
        employee_ID: employeeID,
        project_ID: projectID,
        percent: percent,
      });
    }

    await UPDATE(Employees)
      .set({ allocation: newAllocation })
      .where({ ID: employeeID });

    return {
      message: "Allocation updated",
      allocation: newAllocation,
    };
  });

  this.on("deallocateEmployee", async (req) => {
    const { employeeID, projectID, percent } = req.data;

    if (percent <= 0) {
      req.error(400, "Percent must be > 0");
    }

    const emp = await SELECT.one.from(Employees).where({ ID: employeeID });

    if (!emp) {
      req.error(404, "Employee not found");
    }

    const existing = await SELECT.one.from(Allocations).where({
      employee_ID: employeeID,
      project_ID: projectID,
    });

    if (!existing) {
      req.error(404, "Allocation not found");
    }

    if (percent > existing.percent) {
      req.error(400, "Cannot deallocate more than assigned");
    }

    const newPercent = existing.percent - percent;

    if (newPercent === 0) {
      await DELETE.from(Allocations).where({ ID: existing.ID });
    } else {
      await UPDATE(Allocations)
        .set({ percent: newPercent })
        .where({ ID: existing.ID });
    }

    const newAllocation = (emp.allocation || 0) - percent;

    await UPDATE(Employees)
      .set({ allocation: newAllocation })
      .where({ ID: employeeID });

    return {
      message: "Deallocated",
      allocation: newAllocation,
    };
  });
});
