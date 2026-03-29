export const documentQueue = {
  add: jest.fn().mockResolvedValue({ id: "mock-bull-job-id" }),
};
