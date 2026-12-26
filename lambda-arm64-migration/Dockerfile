# Dockerfile
FROM public.ecr.aws/lambda/nodejs:22
COPY dist/handler.mjs ${LAMBDA_TASK_ROOT}/
CMD ["handler.handler"]
