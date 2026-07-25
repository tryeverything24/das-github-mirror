import { BadRequestException } from "@nestjs/common";
import { MinersController } from "./miners.controller";
import { MinersService } from "./miners.service";

// The GET endpoints hand `since` straight to SQL as a `::timestamptz`
// parameter. The controller must reject values Postgres would choke on —
// turning a client mistake into a 400 instead of a QueryFailedError 500 —
// and normalize accepted values to ISO, exactly like the POST endpoints'
// parseSinceByRepo and the dashboard controller already do.
function makeController(): {
  controller: MinersController;
  getPullRequests: jest.Mock;
  getIssues: jest.Mock;
} {
  const getPullRequests = jest.fn().mockResolvedValue({});
  const getIssues = jest.fn().mockResolvedValue({});
  const service = { getPullRequests, getIssues } as unknown as MinersService;
  return {
    controller: new MinersController(service),
    getPullRequests,
    getIssues,
  };
}

describe("GET /miners/:githubId/pulls `since` validation", () => {
  it("rejects a non-timestamp `since` with 400 before reaching the service", async () => {
    const { controller, getPullRequests } = makeController();

    await expect(
      controller.getPullRequests("1", "banana"),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(getPullRequests).not.toHaveBeenCalled();
  });

  it("normalizes a valid `since` to a full ISO timestamp", async () => {
    const { controller, getPullRequests } = makeController();

    await controller.getPullRequests("1", "2026-06-01");

    expect(getPullRequests).toHaveBeenCalledTimes(1);
    expect(getPullRequests.mock.calls[0][1]).toBe("2026-06-01T00:00:00.000Z");
  });

  it("falls back to the default window when `since` is omitted", async () => {
    const { controller, getPullRequests } = makeController();

    await controller.getPullRequests("1");

    expect(getPullRequests).toHaveBeenCalledTimes(1);
    const since: unknown = getPullRequests.mock.calls[0][1];
    expect(typeof since).toBe("string");
    expect(Number.isNaN(Date.parse(since as string))).toBe(false);
  });
});

describe("GET /miners/:githubId/issues `since` validation", () => {
  it("rejects a non-timestamp `since` with 400 before reaching the service", async () => {
    const { controller, getIssues } = makeController();

    await expect(controller.getIssues("1", "banana")).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(getIssues).not.toHaveBeenCalled();
  });

  it("passes null when `since` is omitted (open-issue load counting mode)", async () => {
    const { controller, getIssues } = makeController();

    await controller.getIssues("1");

    expect(getIssues).toHaveBeenCalledTimes(1);
    expect(getIssues.mock.calls[0][1]).toBeNull();
  });

  it("treats an empty `since` as omitted instead of casting '' to timestamptz", async () => {
    const { controller, getIssues } = makeController();

    await controller.getIssues("1", "");

    expect(getIssues).toHaveBeenCalledTimes(1);
    expect(getIssues.mock.calls[0][1]).toBeNull();
  });

  it("normalizes a valid `since` to a full ISO timestamp", async () => {
    const { controller, getIssues } = makeController();

    await controller.getIssues("1", "2026-06-01");

    expect(getIssues).toHaveBeenCalledTimes(1);
    expect(getIssues.mock.calls[0][1]).toBe("2026-06-01T00:00:00.000Z");
  });
});
