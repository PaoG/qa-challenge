// Orders service.
//
// Serves the order page, and returns an order together with product
// recommendations. Runs on port 8001 and calls the recommendations service
// on port 8002.

using System.Diagnostics;
using System.Text.Json;
using OpenTelemetry.Exporter;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

var builder = WebApplication.CreateBuilder(args);

// --- Telemetry ---------------------------------------------------------------
// Traces from this service are sent to the OpenTelemetry Collector on port 4318,
// which forwards them to Grafana.
builder.Services.AddOpenTelemetry()
    .ConfigureResource(resource => resource.AddService("orders"))
    .WithTracing(tracing => tracing
        .AddAspNetCoreInstrumentation()
        .AddHttpClientInstrumentation()
        .AddOtlpExporter(options =>
        {
            options.Endpoint = new Uri("http://localhost:4318/v1/traces");
            options.Protocol = OtlpExportProtocol.HttpProtobuf;
        }));

builder.Services.AddHttpClient("recommendations", client =>
{
    client.BaseAddress = new Uri("http://localhost:8002");
    client.Timeout = TimeSpan.FromSeconds(5);
});

var app = builder.Build();
app.UseDefaultFiles();
app.UseStaticFiles();

// --- Practice data -----------------------------------------------------------
var customers = new Dictionary<string, Customer>
{
    ["C-001"] = new("C-001", "Jordan Lee", "jordan.lee@example.com"),
    ["C-002"] = new("C-002", "Sam Rivera", "sam.rivera@example.com"),
    ["C-003"] = new("C-003", "Alex Chen", "alex.chen@example.com"),
    ["C-004"] = new("C-004", "Priya Nair", "priya.nair@example.com"),
    ["C-005"] = new("C-005", "Mateo Silva", "mateo.silva@example.com"),
};

var orders = new Dictionary<string, Order>
{
    ["A1001"] = new("C-001", ["Trail Running Shoes", "Wool Hiking Socks"]),
    ["A1002"] = new("C-002", ["Insulated Water Bottle"]),
    ["A1003"] = new("C-003", ["Snowboard", "Snowboard Bindings"]),
    ["A1004"] = new("C-004", ["Rain Shell Jacket"]),
    ["A1005"] = new("C-005", ["Trekking Poles", "Headlamp", "Daypack 20L", "Merino Base Layer"]),
    ["A1006"] = new("C-001", ["Ski Goggles"]),
};

async Task<JsonElement> GetRecommendations(IHttpClientFactory httpClients, Customer customer, List<string> items, int limit)
{
    var client = httpClients.CreateClient("recommendations");
    var response = await client.PostAsJsonAsync("/recommend", new
    {
        customer,
        purchased = items,
        limit,
    });
    response.EnsureSuccessStatusCode();
    var body = await response.Content.ReadFromJsonAsync<JsonElement>();
    return body.GetProperty("recommendations");
}

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

// The order page uses this.
app.MapGet("/orders/{orderId}", async (string orderId, IHttpClientFactory httpClients, ILogger<Program> log) =>
{
    if (!orders.TryGetValue(orderId, out var order))
    {
        return Results.NotFound(new { detail = "order not found" });
    }

    var customer = customers[order.CustomerId];
    log.LogInformation("Order {OrderId} requested", orderId);

    // Lets support find all the requests for a customer.
    Activity.Current?.SetTag("customer.email", customer.Email);

    return Results.Ok(new
    {
        order_id = orderId,
        items = order.Items,
        recommendations = await GetRecommendations(httpClients, customer, order.Items, 3),
    });
});

// Public API for partners: recommendations only.
app.MapGet("/orders/{orderId}/recommendations", async (string orderId, int? limit, IHttpClientFactory httpClients) =>
{
    var order = orders.GetValueOrDefault(orderId) ?? Order.Guest;
    var customer = customers.GetValueOrDefault(order.CustomerId) ?? Customer.Guest;

    return Results.Ok(new
    {
        order_id = orderId,
        recommendations = await GetRecommendations(httpClients, customer, order.Items, limit ?? 3),
    });
});

app.Run();

record Customer(string Id, string Name, string Email)
{
    public static readonly Customer Guest = new("GUEST", "Guest", "");
}

record Order(string CustomerId, List<string> Items)
{
    public static readonly Order Guest = new("GUEST", []);
}
