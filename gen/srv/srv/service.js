const cds = require("@sap/cds");
const { SELECT } = require("@sap/cds/lib/ql/cds-ql");

module.exports = cds.service.impl(async function () {
  const { Employees, EmployeeSkills, ProjectRequirements } = this.entities;

  this.on("findBestEmployees", async (req) => {
    const { projectID } = req.data;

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
          employee: emp.name,
          score: r.score,
        });
      }
    }

    return result;
  });
});
