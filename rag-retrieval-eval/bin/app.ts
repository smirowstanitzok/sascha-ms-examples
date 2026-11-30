// bin/app.ts
import { App } from "aws-cdk-lib";
import { RagEvalStack } from "../lib/rag-eval-stack.js";

const app = new App();
new RagEvalStack(app, "RagEvalStack");
