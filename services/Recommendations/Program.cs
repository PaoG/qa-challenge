// Recommendations service.
//
// Asks an AI model which products a customer is likely to want next.
// Runs on port 8002 and calls the AI model on port 8003.

using OpenTelemetry.Exporter;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;
using Recommendations;

var builder = WebApplication.CreateBuilder(args);

// --- Telemetry ---------------------------------------------------------------
builder.Services.AddOpenTelemetry()
    .ConfigureResource(resource => resource.AddService("recommendations"))
    .WithTracing(tracing => tracing
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddOtlpExporter(options =>
        {
            options.Endpoint = new Uri("http://localhost:4318/v1/traces");
            options.Protocol = OtlpExportProtocol.HttpProtobuf;
        }));

builder.Services.AddHttpClient<IModelClient, ModelClient>();

var app = builder.Build();

const string FallbackReason = "Popular with other customers";

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.MapPost("/recommend", async (RecommendRequest req, IModelClient model, ILogger<Program> log) =>
{
    var candidates = Catalog.Products.Where(p => !req.Purchased.Contains(p.Name)).ToList();
    log.LogInformation("Recommending for customer {CustomerId} from {Count} products", req.Customer.Id, candidates.Count);

    List<ModelResult> results;
    try
    {
        results = await Scoring.ScoreAsync(model, req.Customer, req.Purchased, candidates);
    }
    catch (HttpRequestException ex)
    {
        log.LogWarning("The AI model failed ({Status}); showing best-sellers instead", ex.StatusCode);
        results = [];
    }

    if (results.Count == 0)
    {
        var popular = Ranking.BestSellers(candidates, req.Limit)
            .Select(p => new Recommendation(p.ProductId, p.Name, FallbackReason, null));
        return Results.Ok(new { source = "best-sellers", recommendations = popular });
    }

    var recommendations = Ranking.Top(results, req.Limit)
        .Select(r => new Recommendation(
            r.ProductId,
            Catalog.Find(r.ProductId)?.Name ?? r.ProductId,
            Reasons.Clean(r.Reason),
            r.Score));
    return Results.Ok(new { source = "ai", recommendations });
});

app.Run();

// Lets tests start this app.
public partial class Program { }
